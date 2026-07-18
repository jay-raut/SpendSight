require("dotenv").config();
const express = require("express");
const multer = require("multer");
const { PutObjectCommand } = require("@aws-sdk/client-s3");
const s3 = require("../s3");
const pool = require("../postgres_auth");
const crypto = require("crypto");

const router = express.Router();

const upload = multer({ storage: multer.memoryStorage() });

router.post("/csv", upload.single("file"), async (req, res) => {
  let client;

  try {
    const user = req.user;

    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    if (!req.file.mimetype.includes("csv")) {
      return res.status(400).json({ error: "Only CSV files allowed" });
    }

    const key = `raw/${user.user_id}/${Date.now()}_${crypto.randomUUID()}.csv`;

    // 1. Upload to S3 (external side effect first, OK here since idempotent via key)
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET_NAME,
        Key: key,
        Body: req.file.buffer,
        ContentType: req.file.mimetype,
        Metadata: {
          original_filename: req.file.originalname,
          user_id: String(user.user_id),
        },
      }),
    );

    client = await pool.connect();
    await client.query("BEGIN");

    const statusRes = await client.query(`
      SELECT processing_status_id
      FROM processing_status
      WHERE processing_status_type = 'QUEUED'
    `);

    const fileTypeRes = await client.query(`
      SELECT statement_file_type_id
      FROM statement_file_type
      WHERE statement_file_type_name = 'CSV-TD'
    `);

    const queuedStatusId = statusRes.rows[0].processing_status_id;
    const fileTypeId = fileTypeRes.rows[0].statement_file_type_id;

    const uploadRes = await client.query(
      `INSERT INTO user_statement_uploads
       (user_id, filename, file_hash, s3_bucket, s3_key, statement_file_type_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       RETURNING upload_id`,
      [user.user_id, req.file.originalname, crypto.createHash("sha256").update(req.file.buffer).digest("hex"), process.env.S3_BUCKET_NAME, key, fileTypeId],
    );

    const uploadId = uploadRes.rows[0].upload_id;

    const jobRes = await client.query(
      `INSERT INTO user_statement_processing_jobs
       (user_statement_upload_id, processing_status_id, retry_count, created_at)
       VALUES ($1, $2, 0, NOW())
       RETURNING user_statement_processing_jobs_id`,
      [uploadId, queuedStatusId],
    );

    const jobId = jobRes.rows[0].user_statement_processing_jobs_id;

    await client.query(
      `INSERT INTO job_outbox (upload_id, payload, status, topic)
       VALUES ($1, $2, 'PENDING', 'staging')`,
      [
        uploadId,
        JSON.stringify({
          job_id: jobId,
          upload_id: uploadId,
          user_id: user.user_id,
          s3_bucket: process.env.S3_BUCKET_NAME,
          s3_key: key,
          file_type_id: fileTypeId,
          event_type: "PROCESS_UPLOAD",
        }),
      ],
    );

    await client.query("COMMIT");

    return res.status(200).json({
      message: "File uploaded successfully",
      upload_id: uploadId,
      job_id: jobId,
      status: "QUEUED",
    });
  } catch (err) {
    if (client) await client.query("ROLLBACK");

    console.error("Upload error:", err);

    return res.status(500).json({
      error: "Upload failed",
      error_message: err.message,
    });
  } finally {
    if (client) client.release();
  }
});

module.exports = router;
