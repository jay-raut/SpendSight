CREATE TABLE public.user_statement_uploads (
    upload_id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    filename text NOT NULL,
    file_hash char(64) NOT NULL,
    s3_bucket text NOT NULL,
    s3_key text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    statement_file_type_id uuid NOT NULL,
    CONSTRAINT user_statement_uploads_pk
        PRIMARY KEY (upload_id),
    CONSTRAINT user_statement_uploads_unique_hash
        UNIQUE (user_id, file_hash),
    CONSTRAINT user_statement_uploads_file_type_fk
        FOREIGN KEY (statement_file_type_id)
        REFERENCES public.statement_file_type(statement_file_type_id),
    CONSTRAINT user_statement_uploads_users_fk
        FOREIGN KEY (user_id)
        REFERENCES public.users(user_id)
        ON DELETE CASCADE
);