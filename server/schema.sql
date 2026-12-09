-- Badminton Session Manager schema (PostgreSQL)

CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
    id          SERIAL PRIMARY KEY,
    title       TEXT NOT NULL,
    venue       TEXT NOT NULL,
    starts_at   TIMESTAMPTZ NOT NULL,
    courts      INTEGER NOT NULL CHECK (courts > 0),
    max_players INTEGER NOT NULL CHECK (max_players > 0),
    court_cost  NUMERIC(8,2) NOT NULL DEFAULT 0,  -- total cost for all courts
    shuttle_cost NUMERIC(8,2) NOT NULL DEFAULT 0, -- total cost of shuttlecocks
    created_by  INTEGER NOT NULL REFERENCES users(id),
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS signups (
    id          SERIAL PRIMARY KEY,
    session_id  INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    user_id     INTEGER NOT NULL REFERENCES users(id),
    status      TEXT NOT NULL CHECK (status IN ('confirmed', 'waitlist')),
    signed_up_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (session_id, user_id)
);
