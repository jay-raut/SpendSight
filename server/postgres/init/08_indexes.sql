-- =========================================================
-- JOB PROCESSING (QUEUE PERFORMANCE)
-- =========================================================

-- Main job queue scan (most important index)
CREATE INDEX IF NOT EXISTS idx_jobs_queue_fast
ON public.user_statement_processing_jobs
(processing_status_id, created_at, user_statement_upload_id);

-- Faster retry polling (workers picking up failed jobs)
CREATE INDEX IF NOT EXISTS idx_jobs_retry
ON public.user_statement_processing_jobs(next_retry_at)
WHERE next_retry_at IS NOT NULL;


-- =========================================================
-- UPLOADS (USER LOOKUPS)
-- =========================================================

-- Fetch all uploads for a user
CREATE INDEX IF NOT EXISTS idx_uploads_user_id
ON public.user_statement_uploads(user_id);

-- Filter uploads by file type (useful for parsing pipelines)
CREATE INDEX IF NOT EXISTS idx_uploads_file_type
ON public.user_statement_uploads(statement_file_type_id);


-- =========================================================
-- TRANSACTIONS (HEAVY READ TABLE)
-- =========================================================

-- Primary access pattern: user transaction history
CREATE INDEX IF NOT EXISTS idx_transactions_user_date
ON public.user_transactions(user_id, transaction_date);

-- Lookup transactions by upload (pipeline debugging / traceability)
CREATE INDEX IF NOT EXISTS idx_transactions_upload
ON public.user_transactions(upload_id);

-- Monthly aggregation queries (very common in analytics)
CREATE INDEX IF NOT EXISTS idx_transactions_month
ON public.user_transactions(transaction_month);


-- =========================================================
-- OUTBOX PATTERN (KAFKA RELIABILITY)
-- =========================================================

-- Fetch pending events to publish
CREATE INDEX IF NOT EXISTS idx_outbox_status_created
ON public.job_outbox(status, created_at);

-- Retry failed outbox messages efficiently
CREATE INDEX IF NOT EXISTS idx_outbox_retry
ON public.job_outbox(retry_count, status)
WHERE status = 'PENDING';


-- =========================================================
-- AUTH LOOKUPS
-- =========================================================

-- Fast lookup of auth records by user
CREATE INDEX IF NOT EXISTS idx_users_auth_user_id
ON public.users_auth(user_id);

