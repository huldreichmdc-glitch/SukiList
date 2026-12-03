USE sukilist_db;

ALTER TABLE transactions ADD COLUMN is_interest TINYINT(1) NOT NULL DEFAULT 0;
