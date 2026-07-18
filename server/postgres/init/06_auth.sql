CREATE TABLE public.users_auth (
    "password" text NOT NULL,
    auth_id uuid NOT NULL,
    user_id uuid NULL,
    CONSTRAINT users_auth_pk PRIMARY KEY (auth_id),
    CONSTRAINT users_auth_users_fk FOREIGN KEY (user_id)
        REFERENCES public.users(user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
);