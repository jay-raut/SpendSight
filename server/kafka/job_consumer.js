const path = require("path");

require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
});

const { Kafka } = require("kafkajs");
const { spawn } = require("node:child_process");
const fs = require("fs");
const pool = require("../postgres_auth");

const sparkApp = path.resolve(__dirname, "../spark_job/spark_csv_parser.py");

if (!fs.existsSync(sparkApp)) {
  throw new Error(`Spark application not found at: ${sparkApp}`);
}

const kafka = new Kafka({
  clientId: "spendsight-worker",
  brokers: ["localhost:9092"],
});

const consumer = kafka.consumer({
  groupId: "worker-test-group",
});

let statusCache = {};

//
// Cache processing statuses
//
const loadStatuses = async () => {
  const res = await pool.query(`
    SELECT processing_status_id, processing_status_type
    FROM processing_status
  `);

  for (const row of res.rows) {
    statusCache[row.processing_status_type] = row.processing_status_id;
  }
};

//
// Outbox insert
//
const insertOutboxEvent = async (client, topic, uploadId, payload) => {
  await client.query(
    `
    INSERT INTO job_outbox (
      upload_id,
      topic,
      payload,
      status,
      created_at
    )
    VALUES ($1, $2, $3, 'PENDING', NOW())
    `,
    [uploadId, topic, JSON.stringify(payload)],
  );
};

//
// Run Spark job
//
const runSparkJob = (job) => {
  return new Promise((resolve, reject) => {
    const sparkJob = spawn("docker", ["exec", "spark-master", "/opt/spark/bin/spark-submit", "--master", "spark://spark-master:7077", "/opt/spark/jobs/spark_csv_parser.py", JSON.stringify(job)]);

    sparkJob.stdout.on("data", (data) => {
      console.log(`SPARK: ${data.toString()}`);
    });

    sparkJob.stderr.on("data", (data) => {
      console.log(`SPARK LOG: ${data.toString()}`);
    });

    sparkJob.on("error", (err) => {
      reject(err);
    });

    sparkJob.on("close", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Spark exited with code ${code}`));
      }
    });
  });
};

//
// Worker
//
const run = async () => {
  await loadStatuses();

  await consumer.connect();

  await consumer.subscribe({
    topic: "staging",
    fromBeginning: true,
  });

  console.log("Worker listening for jobs...");

  await consumer.run({
    autoCommit: false,

    eachMessage: async ({ topic, partition, message }) => {
      const jobMsg = JSON.parse(message.value.toString());

      console.log(topic, partition, message.offset, jobMsg);

      const client = await pool.connect();

      let jobId;
      let retryCount;

      try {
        //
        // Claim job
        //
        await client.query("BEGIN");

        const claim = await client.query(
          `
          UPDATE user_statement_processing_jobs
          SET processing_status_id = $1,
              started_at = NOW()
          WHERE user_statement_upload_id = $2
            AND processing_status_id = $3
          RETURNING
            user_statement_processing_jobs_id,
            retry_count;
          `,
          [statusCache.PROCESSING, jobMsg.upload_id, statusCache.QUEUED],
        );

        //
        // Already claimed
        //
        if (claim.rowCount === 0) {
          await client.query("COMMIT");

          console.log("Already claimed:", jobMsg.upload_id);

          await consumer.commitOffsets([
            {
              topic,
              partition,
              offset: (Number(message.offset) + 1).toString(),
            },
          ]);

          return;
        }

        jobId = claim.rows[0].user_statement_processing_jobs_id;

        retryCount = claim.rows[0].retry_count;

        await client.query("COMMIT");

        console.log("Processing:", jobMsg.upload_id, "| retry:", retryCount);

        const job = {
          job_id: jobMsg.job_id,
          s3_key: jobMsg.s3_key,
          user_id: jobMsg.user_id,
          upload_id: jobMsg.upload_id,
          event_type: jobMsg.event_type,
          file_type_id: jobMsg.file_type_id,
        };

        //
        // Run Spark synchronously
        //
        await runSparkJob(job);

        //
        // Spark succeeded
        // Write completion event to outbox
        //
        await client.query("BEGIN");

        await client.query(
          `
          UPDATE user_statement_processing_jobs
          SET processing_status_id = $1,
              completed_at = NOW()
          WHERE user_statement_processing_jobs_id = $2
          `,
          [statusCache.COMPLETED, jobId],
        );

        await insertOutboxEvent(client, "worker-job-events", job.upload_id, {
          event_type: "JOB_COMPLETED",
          job_id: jobId,
          upload_id: job.upload_id,
          retry_count: retryCount,
        });

        await client.query("COMMIT");

        try {
          await consumer.commitOffsets([
            {
              topic,
              partition,
              offset: (Number(message.offset) + 1).toString(),
            },
          ]);
        } catch (err) {
          console.error("Could not commit offsets:", err);
        }

        console.log("Queued COMPLETED event:", job.upload_id);
      } catch (err) {
        console.error("Worker error:", err);

        try {
          await client.query("ROLLBACK");
        } catch {}

        //
        // Failure event
        //
        try {
          await client.query("BEGIN");

          await client.query(
            `
            UPDATE user_statement_processing_jobs
            SET processing_status_id = $1
            WHERE user_statement_processing_jobs_id = $2
            `,
            [statusCache.FAILED, jobId],
          );

          await insertOutboxEvent(client, "worker-job-events", jobMsg.upload_id, {
            event_type: "JOB_FAILED",
            job_id: jobId,
            upload_id: jobMsg.upload_id,
            retry_count: retryCount,
            error: err.message,
          });

          await client.query("COMMIT");

          await consumer.commitOffsets([
            {
              topic,
              partition,
              offset: (Number(message.offset) + 1).toString(),
            },
          ]);

          console.log("Queued FAILED event:", jobMsg.upload_id);
        } catch (outboxErr) {
          await client.query("ROLLBACK");

          console.error("Failed inserting failure event:", outboxErr);
        }
      } finally {
        client.release();
      }
    },
  });
};

run().catch(console.error);
