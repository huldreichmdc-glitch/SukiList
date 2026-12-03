USE sukilist_db;

ALTER TABLE products ADD COLUMN cost_price DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE transactions ADD COLUMN due_date DATE NULL;
ALTER TABLE transactions ADD COLUMN unit_cost DECIMAL(10,2) NULL;
