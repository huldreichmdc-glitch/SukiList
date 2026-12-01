USE sukilist_db;

ALTER TABLE transactions
  MODIFY COLUMN type ENUM('utang','payment','sale') NOT NULL;

ALTER TABLE customers
  ADD COLUMN is_walkin TINYINT(1) NOT NULL DEFAULT 0;
