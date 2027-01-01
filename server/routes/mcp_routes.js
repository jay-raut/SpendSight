const express = require("express");
const router = express.Router();

require("dotenv").config();

const pool = require("../postgres_auth");

let statusCache = {};

const loadStatuses = async () => {
  const res = await pool.query(`
    SELECT processing_status_id, processing_status_type
    FROM processing_status
  `);

  for (const row of res.rows) {
    statusCache[row.processing_status_type] = row.processing_status_id;
    console.log(`Loaded status: ${row.processing_status_type} with ID: ${row.processing_status_id}`);
  }
};

router.get("/job_status", async (req, res) => {
  const client = await pool.connect();
  const { processing_status } = req.query;

  try {
    const result = await client.query(
      `
  SELECT
    j.user_statement_processing_jobs_id,
    j.user_statement_upload_id,
    j.retry_count,
    j.started_at,
    j.completed_at,
    j.next_retry_at,
    j.created_at,

    p.processing_status_id,
    p.processing_status_type,

    u.user_id,
    u.filename,
    u.file_hash,
    u.s3_bucket,
    u.s3_key,
    u.statement_file_type_id,
    u.created_at AS upload_created_at

  FROM user_statement_processing_jobs j

  JOIN processing_status p
    ON j.processing_status_id = p.processing_status_id

  JOIN user_statement_uploads u
    ON j.user_statement_upload_id = u.upload_id

  WHERE j.processing_status_id = $1
  `,
      [statusCache[processing_status]],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: `No jobs found with status: ${processing_status}`,
      });
    }

    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  } finally {
    client.release();
  }
});

router.post("/retry_job", async (req, res) => {
  let client;

  try {
    const { job_id } = req.body;

    if (!job_id) {
      return res.status(400).json({
        message: "job_id is required",
      });
    }

    client = await pool.connect();
    await client.query("BEGIN");

    // 1. Find existing job
    const jobRes = await client.query(
      `
      SELECT 
        j.*,
        p.processing_status_type
      FROM user_statement_processing_jobs j
      JOIN processing_status p
        ON j.processing_status_id = p.processing_status_id
      WHERE j.user_statement_processing_jobs_id = $1
      `,
      [job_id],
    );

    if (jobRes.rows.length === 0) {
      throw new Error("Job not found");
    }

    const job = jobRes.rows[0];

    // 2. Only allow retrying completed or failed jobs
    if (job.processing_status_type !== "FAILED" && job.processing_status_type !== "COMPLETED") {
      return res.status(400).json({
        message: `Cannot retry job with status ${job.processing_status_type}`,
      });
    }

    // 3. Get upload metadata
    const uploadRes = await client.query(
      `
      SELECT
        user_id,
        s3_bucket,
        s3_key,
        statement_file_type_id
      FROM user_statement_uploads
      WHERE upload_id = $1
      `,
      [job.user_statement_upload_id],
    );

    if (uploadRes.rows.length === 0) {
      throw new Error("Upload not found");
    }

    const upload = uploadRes.rows[0];

    // 4. Get QUEUED status id
    const statusRes = await client.query(
      `
      SELECT processing_status_id
      FROM processing_status
      WHERE processing_status_type = 'QUEUED'
      `,
    );

    if (statusRes.rows.length === 0) {
      throw new Error("QUEUED status not found");
    }

    const queuedStatusId = statusRes.rows[0].processing_status_id;

    // 5. Create new job attempt
    const newJobRes = await client.query(
      `
      INSERT INTO user_statement_processing_jobs
      (
        user_statement_upload_id,
        processing_status_id,
        retry_count,
        created_at
      )
      VALUES ($1, $2, $3, NOW())
      RETURNING user_statement_processing_jobs_id
      `,
      [job.user_statement_upload_id, queuedStatusId, job.retry_count + 1],
    );

    const newJobId = newJobRes.rows[0].user_statement_processing_jobs_id;

    // 6. Create outbox event
    await client.query(
      `
      INSERT INTO job_outbox
      (
        upload_id,
        payload,
        status,
        topic
      )
      VALUES ($1, $2, 'PENDING', 'staging')
      `,
      [
        job.user_statement_upload_id,
        JSON.stringify({
          job_id: newJobId,
          upload_id: job.user_statement_upload_id,
          user_id: upload.user_id,
          s3_bucket: upload.s3_bucket,
          s3_key: upload.s3_key,
          file_type_id: upload.statement_file_type_id,
          event_type: "PROCESS_UPLOAD",
        }),
      ],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      message: "Retry queued",
      previous_job_id: job_id,
      new_job_id: newJobId,
      status: "QUEUED",
    });
  } catch (err) {
    if (client) {
      await client.query("ROLLBACK");
    }

    console.error("Retry job error:", err);

    return res.status(500).json({
      error: err.message,
    });
  } finally {
    if (client) {
      client.release();
    }
  }
});

loadStatuses();
module.exports = router;
