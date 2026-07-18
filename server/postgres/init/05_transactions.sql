CREATE TABLE public.user_transactions (
    transaction_id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    upload_id uuid NOT NULL,
    transaction_date date NOT NULL,
    transaction_month date NOT NULL,
    amount numeric(12, 2) NOT NULL,
    transaction_category text DEFAULT 'Other'::text NOT NULL,
    created_at timestamptz DEFAULT now() NOT NULL,
    CONSTRAINT user_transactions_pk PRIMARY KEY (transaction_id, transaction_month),
    CONSTRAINT user_transactions_uploads_fk FOREIGN KEY (upload_id)
        REFERENCES public.user_statement_uploads(upload_id) ON DELETE CASCADE,
    CONSTRAINT user_transactions_users_fk FOREIGN KEY (user_id)
        REFERENCES public.users(user_id) ON DELETE CASCADE
)
PARTITION BY RANGE (transaction_month);