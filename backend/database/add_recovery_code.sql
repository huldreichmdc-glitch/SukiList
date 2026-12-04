USE sukilist_db;

ALTER TABLE users ADD COLUMN recovery_hash VARCHAR(255) NULL;
