const path = require("path");
require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
});

const pool = require("../postgres_auth");

const INTERVAL_MS = 2000;
const TIMEOUT_SECONDS = 120;
const BATCH_SIZE = 100;

let statusCache = {};

const loadStatuses = async () => {
  const res = await pool.query(`
    SELECT processing_status_id, processing_status_type
    FROM processing_status
  `);

  for (const row of res.rows) {
    statusCache[row.processing_status_type] = row.processing_status_id;
  }
};

const fetchStuckProcessingJobs = async (client) => {
  return client.query(
    `
    SELECT *
    FROM user_statement_processing_jobs
    WHERE processing_status_id = $1
      AND started_at IS NOT NULL
      AND started_at < NOW() - ($2 || ' seconds')::INTERVAL
    ORDER BY started_at ASC
    FOR UPDATE SKIP LOCKED
    LIMIT $3
    `,
    [statusCache.PROCESSING, TIMEOUT_SECONDS, BATCH_SIZE],
  );
};

const moveToRetry = async (client, job) => {
  await client.query(
    `
    UPDATE user_statement_processing_jobs
    SET processing_status_id = $1,
        next_retry_at = NOW() + INTERVAL '5 seconds',
        started_at = NULL,
        retry_count = retry_count + 1
    WHERE user_statement_processing_jobs_id = $2
    `,
    [statusCache.RETRY, job.user_statement_processing_jobs_id],
  );
};

const fetchRetryJobs = async (client) => {
  return client.query(
    `
    SELECT *
    FROM user_statement_processing_jobs
    WHERE processing_status_id = $1
      AND next_retry_at <= NOW()
      AND retry_count <= 5
    ORDER BY next_retry_at ASC
    FOR UPDATE SKIP LOCKED
    LIMIT $2
    `,
    [statusCache.RETRY, BATCH_SIZE],
  );
};

const requeueJob = async (client, job) => {
  await client.query(
    `
    UPDATE user_statement_processing_jobs
    SET processing_status_id = $1,
        next_retry_at = NULL
    WHERE user_statement_processing_jobs_id = $2
    `,
    [statusCache.QUEUED, job.user_statement_processing_jobs_id],
  );

  // push back to outbox
  await client.query(
    `
    INSERT INTO job_outbox (upload_id, payload, status, created_at, topic)
    VALUES ($1, $2, 'PENDING', NOW(), 'staging')
    `,
    [
      job.user_statement_upload_id,
      JSON.stringify({
        job_id: job.user_statement_processing_jobs_id,
        upload_id: job.user_statement_upload_id,
        event_type: "PROCESS_UPLOAD_RETRY",
        retry_count: job.retry_count,
      }),
    ],
  );
};

const markFailed = async (client, job) => {
  await client.query(
    `
    UPDATE user_statement_processing_jobs
    SET processing_status_id = $1,
        completed_at = NOW()
    WHERE user_statement_processing_jobs_id = $2
    `,
    [statusCache.FAILED, job.user_statement_processing_jobs_id],
  );
};

const process = async () => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const stuckRes = await fetchStuckProcessingJobs(client);

    for (const job of stuckRes.rows) {
      console.log("Stuck job → RETRY:", job.user_statement_upload_id);
      await moveToRetry(client, job);
    }

    const retryRes = await fetchRetryJobs(client);

    for (const job of retryRes.rows) {
      if (job.retry_count >= 5) {
        await markFailed(client, job);
        console.log("Marked FAILED:", job.user_statement_upload_id);
        continue;
      }

      console.log("Retrying job:", job.user_statement_upload_id);
      await requeueJob(client, job);
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Watcher error:", err);
  } finally {
    client.release();
  }
};

const start = async () => {
  await loadStatuses();

  console.log("Watcher started...");

  while (true) {
    try {
      await process();
    } catch (err) {
      console.error("Loop error:", err);
    }

    await new Promise((r) => setTimeout(r, INTERVAL_MS));
  }
};

start().catch(console.error);
