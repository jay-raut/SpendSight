const path = require("path");

require("dotenv").config({
  path: path.resolve(__dirname, "../.env"),
});

const pool = require("../postgres_auth");
const { Kafka } = require("kafkajs");

const kafka = new Kafka({
  clientId: "spendsight-outbox-worker",
  brokers: ["localhost:9092"],
});

const producer = kafka.producer();

const BATCH_SIZE = 100;
const POLL_INTERVAL_MS = 2000;

let running = false;

const connectKafka = async () => {
  await producer.connect();
  console.log("Outbox worker connected to Kafka");
};

const claimBatch = async () => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const res = await client.query(
      `
      SELECT
        id,
        topic,
        upload_id,
        payload,
        retry_count
      FROM job_outbox
      WHERE status = 'PENDING'
      ORDER BY created_at ASC
      FOR UPDATE SKIP LOCKED
      LIMIT $1
      `,
      [BATCH_SIZE],
    );

    if (res.rows.length === 0) {
      await client.query("COMMIT");
      return [];
    }

    const ids = res.rows.map((r) => r.id);

    await client.query(
      `
      UPDATE job_outbox
      SET status = 'CLAIMED'
      WHERE id = ANY($1)
      `,
      [ids],
    );

    await client.query("COMMIT");

    return res.rows;
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Claim batch error:", err);
    return [];
  } finally {
    client.release();
  }
};

const processJob = async (row) => {
  const client = await pool.connect();

  try {
    await producer.send({
      topic: row.topic,
      messages: [
        {
          key: String(row.upload_id),
          value: typeof row.payload === "string" ? row.payload : JSON.stringify(row.payload),
        },
      ],
    });

    await client.query("BEGIN");

    await client.query(
      `
      UPDATE job_outbox
      SET status = 'SENT',
          sent_at = NOW()
      WHERE id = $1
      `,
      [row.id],
    );

    await client.query("COMMIT");

    console.log(`Sent outbox event ${row.id} -> topic: ${row.topic}`);
  } catch (err) {
    await client.query("ROLLBACK");

    console.error(`Failed sending outbox event ${row.id}:`, err);

    await pool.query(
      `
      UPDATE job_outbox
      SET status = 'PENDING',
          retry_count = retry_count + 1
      WHERE id = $1
      `,
      [row.id],
    );
  } finally {
    client.release();
  }
};

const processBatch = async () => {
  const jobs = await claimBatch();

  if (jobs.length === 0) {
    return;
  }

  for (const job of jobs) {
    await processJob(job);
  }
};

//
// Main loop
//
const start = async () => {
  if (running) return;

  running = true;

  await connectKafka();

  console.log("Outbox worker started...");

  while (true) {
    try {
      await processBatch();
    } catch (err) {
      console.error("Worker loop error:", err);
    }

    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
};

start().catch(console.error);
