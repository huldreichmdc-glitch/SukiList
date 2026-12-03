USE sukilist_db;

ALTER TABLE users ADD COLUMN interest_rate DECIMAL(5,2) NOT NULL DEFAULT 0;
