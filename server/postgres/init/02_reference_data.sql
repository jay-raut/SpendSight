CREATE TABLE public.processing_status (
    processing_status_id uuid DEFAULT gen_random_uuid() NOT NULL,
    processing_status_type text NOT NULL,
    CONSTRAINT processing_status_pk PRIMARY KEY (processing_status_id)
);

CREATE TABLE public.statement_file_type (
    statement_file_type_id uuid DEFAULT gen_random_uuid() NOT NULL,
    bank_id uuid NOT NULL,
    format text NOT NULL,
    statement_file_type_name text NOT NULL,
    CONSTRAINT file_type_pk PRIMARY KEY (statement_file_type_id),
    CONSTRAINT file_type_bank_fk FOREIGN KEY (bank_id)
        REFERENCES public.bank(bank_id)
);

INSERT INTO public.processing_status (processing_status_type)
VALUES
    ('QUEUED'),
    ('PROCESSING'),
    ('RETRY'),
    ('COMPLETED'),
    ('FAILED')
ON CONFLICT DO NOTHING;


INSERT INTO public.statement_file_type (
    statement_file_type_id,
    bank_id,
    format,
    statement_file_type_name
)
VALUES (
    gen_random_uuid(),
    (SELECT bank_id FROM public.bank WHERE bank_name = 'TD'),
    'CSV',
    'CSV-TD'
)
ON CONFLICT (statement_file_type_id) DO NOTHING;