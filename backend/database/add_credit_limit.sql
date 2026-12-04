USE sukilist_db;

ALTER TABLE users ADD COLUMN credit_limit DECIMAL(10,2) NOT NULL DEFAULT 1000;
ALTER TABLE users ADD COLUMN credit_limit_action ENUM('warn','block') NOT NULL DEFAULT 'block';
