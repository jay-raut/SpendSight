# SpendSight

SpendSight is a full-stack personal finance and transaction-processing application. It accepts uploaded bank statement CSV files, stores their metadata in PostgreSQL, publishes processing jobs through Kafka, and executes CSV parsing through Apache Spark.

## Features

- User registration and login with JWT authentication
- CSV bank statement uploads
- S3-backed raw file storage
- PostgreSQL transaction and processing metadata
- Kafka-based asynchronous job delivery
- Apache Spark CSV processing jobs
- Outbox and retry handling for failed or stuck jobs
- MCP tools for querying and retrying processing jobs
- Next.js dashboard and a separate Vite/React frontend implementation

## Architecture

```text
Browser / Next.js or React frontend
            |
            v
     Express API (:8000)
       |         |
       |         +--> AWS S3
       |
       +--> PostgreSQL
       |
       +--> Job outbox
                  |
                  v
                Kafka
                  |
                  v
        Node.js Kafka consumer
                  |
                  v
       Apache Spark on Docker
```

Supporting components:

- `server/` — Express API, authentication, upload routes, Kafka consumers, and workers
- `server/postgres/` — PostgreSQL 16 container and database initialization scripts
- `server/kafka/` — Kafka and ZooKeeper containers
- `server/spark_job/` — Spark containers and CSV parser
- `front-end-v0/spending-dashboard/` — primary Next.js dashboard used by `startup.sh`
- `front-end/spendsight-frontend/` — alternate Vite and React implementation
- `spendsight_mcp_server/` — FastMCP server exposing processing-job tools

## Technology Stack

| Component | Technology |
| --- | --- |
| API | Node.js, Express 5 |
| Primary dashboard | Next.js 15, React 19, Tailwind CSS |
| Alternate dashboard | Vite, React 19 |
| Authentication | bcrypt, JSON Web Tokens |
| Database | PostgreSQL 16 |
| File storage | AWS S3 |
| Messaging | Apache Kafka, KafkaJS |
| Processing | Apache Spark 4 |
| MCP integration | Python, FastMCP, HTTPX |

## Prerequisites

Install the following tools:

- Node.js and npm
- Docker with Docker Compose
- Python 3 for the MCP server
- AWS credentials and an S3 bucket
- Optional: `pnpm` if using the Next.js project as packaged

The Kafka consumer invokes Spark with Docker, so Docker must be running and the Spark containers must be available.

## Environment Variables

Create `server/.env` for the Express API and workers:

```dotenv
DATABASE_URL=postgresql://spend_sight_user:spend_sight_password@localhost:5432/spend_sight
JWT_SECRET=replace-with-a-long-random-secret

AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
S3_BUCKET_NAME=your-bucket-name
```

Create an optional environment for the MCP client if the API is not running locally:

```dotenv
SPENDSIGHT_API=http://localhost:8000/mcp
```

## Installation

Install the Node.js dependencies:

```bash
npm install
npm install --prefix front-end-v0/spending-dashboard
npm install --prefix front-end/spendsight-frontend
```

Create the Python environment for the MCP server:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install fastmcp httpx
```

## Start Infrastructure

Start PostgreSQL:

```bash
docker compose -f server/postgres/docker-compose.yml up -d
```

PostgreSQL initialization scripts under `server/postgres/init/` run automatically on the first container startup.

Start Kafka and create the `staging` and `worker-job-events` topics:

```bash
docker compose -f server/kafka/docker-compose.yml up -d
```

Start Spark:

```bash
docker compose -f server/spark_job/docker-compose.yml up -d
```

## Start the Application

From the repository root, start the API and Next.js dashboard:

```bash
./startup.sh
```

This script starts:

- the Next.js dashboard on `http://localhost:3000`
- the Express API on `http://localhost:8000`

For separate control, run:

```bash
cd server
node server.js
```

```bash
cd front-end-v0/spending-dashboard
npm run dev
```

The API root health check is available at `http://localhost:8000/`.

## Workers

Run the background workers in separate terminals:

```bash
node server/kafka/job_consumer.js
node server/workers/outbox_worker.js
node server/workers/job_watcher_task.js
```

- `job_consumer.js` consumes jobs from Kafka and submits them to Spark.
- `outbox_worker.js` publishes pending database outbox events to Kafka.
- `job_watcher_task.js` moves stuck jobs to retry and eventually marks failed jobs.

## MCP Server

Start the MCP server from the repository root:

```bash
source .venv/bin/activate
python spendsight_mcp_server/main.py
```

The MCP server registers these tools:

- `get_jobs_by_status(status)` — fetches processing jobs by status
- `retry_job(job_id)` — creates a retry attempt for a completed or failed job

By default, the MCP client calls `http://localhost:8000/mcp`.

## API Endpoints

| Method | Endpoint | Authentication | Purpose |
| --- | --- | --- | --- |
| `GET` | `/` | No | API health response |
| `POST` | `/auth/register` | No | Register a user |
| `POST` | `/auth/login` | No | Log in and receive a JWT |
| `POST` | `/auth/validate` | No | Validate a JWT |
| `POST` | `/upload/csv` | Bearer token | Upload a CSV statement |
| `POST` | `/file/statements` | Bearer token | List statements for the authenticated user |
| `GET` | `/mcp/job_status` | No | Query jobs by processing status |
| `POST` | `/mcp/retry_job` | No | Retry a completed or failed job |

## Development Notes

- Send authenticated requests with `Authorization: Bearer <token>`.
- Uploaded CSV files are limited to multipart uploads that include a `file` field.
- The uploader stores files in S3 and creates PostgreSQL upload, processing-job, and outbox records in a transaction.
- Docker Compose starts PostgreSQL on port `5432`, Kafka on `9092`, and the Spark UI on `8080`.
- The alternate Vite frontend can be started with:

```bash
cd front-end/spendsight-frontend
npm run dev
```
