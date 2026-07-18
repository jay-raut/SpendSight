CREATE TABLE public.user_statement_processing_jobs (
    user_statement_processing_jobs_id uuid DEFAULT gen_random_uuid() NOT NULL,
    retry_count int4 DEFAULT 0 NULL,
    started_at timestamptz NULL,
    completed_at timestamptz NULL,
    next_retry_at timestamptz NULL,
    created_at timestamptz DEFAULT now() NULL,
    processing_status_id uuid NOT NULL,
    user_statement_upload_id uuid NOT NULL,
    CONSTRAINT unique_upload_job UNIQUE (user_statement_upload_id),
    CONSTRAINT upload_jobs_pkey PRIMARY KEY (user_statement_processing_jobs_id),
    CONSTRAINT user_statement_processing_jobs_processing_status_fk FOREIGN KEY (processing_status_id)
        REFERENCES public.processing_status(processing_status_id)
);

CREATE INDEX idx_jobs_queue_fast
ON public.user_statement_processing_jobs
(processing_status_id, created_at, user_statement_upload_id);