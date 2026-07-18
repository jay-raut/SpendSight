CREATE TABLE public.users (
    username varchar NOT NULL,
    user_id uuid DEFAULT gen_random_uuid() NOT NULL,
    CONSTRAINT user_id PRIMARY KEY (user_id)
);

CREATE TABLE public.bank (
    bank_id uuid DEFAULT gen_random_uuid() NOT NULL,
    bank_name text NOT NULL,
    CONSTRAINT bank_bank_name_key UNIQUE (bank_name),
    CONSTRAINT bank_pk PRIMARY KEY (bank_id)
);

INSERT INTO public.bank (bank_name)
VALUES ('TD')
ON CONFLICT (bank_name) DO NOTHING;