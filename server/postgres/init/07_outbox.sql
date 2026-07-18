CREATE TABLE public.job_outbox (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    upload_id uuid NOT NULL,
    payload jsonb NOT NULL,
    topic text NOT NULL,
    status text DEFAULT 'PENDING'::text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    sent_at timestamptz NULL,
    retry_count int4 DEFAULT 0 NOT NULL,
    CONSTRAINT job_outbox_pkey PRIMARY KEY (id)
);