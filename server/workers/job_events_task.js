const path = require("path");
require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
});

const { Kafka } = require("kafkajs");
const pool = require("../postgres_auth");

const kafka = new Kafka({
  clientId: "job-orchestrator",
  brokers: ["localhost:9092"],
});

const consumer = kafka.consumer({ groupId: "job-orchestrator-group" });

let statusCache = {};

// load statuses once
const loadStatuses = async () => {
  const res = await pool.query(`
    SELECT processing_status_id, processing_status_type
    FROM processing_status
  `);

  for (const row of res.rows) {
    statusCache[row.processing_status_type] = row.processing_status_id;
  }
};

const run = async () => {
  await loadStatuses();

  await consumer.connect();
  await consumer.subscribe({ topic: "worker-job-events", fromBeginning: false });

  console.log("Orchestrator listening to worker-job-events...");

  await consumer.run({
    eachMessage: async ({ message }) => {
      const event = JSON.parse(message.value.toString());
      const client = await pool.connect();

      try {
        await client.query("BEGIN");

        const { event_type, job_id, retry_count } = event;

        if (event_type === "JOB_COMPLETED") {
          const result = await client.query(
            `
            UPDATE user_statement_processing_jobs
            SET processing_status_id = $1,
                completed_at = NOW()
            WHERE user_statement_processing_jobs_id = $2
              AND processing_status_id = $3
              AND retry_count = $4
            `,
            [statusCache.COMPLETED, job_id, statusCache.PROCESSING, retry_count],
          );

          if (result.rowCount === 0) {
            console.log("Ignored stale completion:", job_id);
          } else {
            console.log("Marked COMPLETED:", job_id);
          }
        } else if (event_type === "JOB_FAILED") {
          const result = await client.query(
            `
            UPDATE user_statement_processing_jobs
            SET processing_status_id = $1
            WHERE user_statement_processing_jobs_id = $2
              AND processing_status_id = $3
              AND retry_count = $4
            `,
            [statusCache.RETRY, job_id, statusCache.PROCESSING, retry_count],
          );

          if (result.rowCount === 0) {
            console.log("Ignored stale failure:", job_id);
          } else {
            console.log("Marked RETRY:", job_id);
          }
        }

        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        console.error("Orchestrator error:", err);
      } finally {
        client.release();
      }
    },
  });
};

run().catch(console.error);
