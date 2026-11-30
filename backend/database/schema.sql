/*CREATE DATABASE IF NOT EXISTS sukilist_db;
USE sukilist_db;

DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS products;

CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'General',
  price DECIMAL(10,2) NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  low_stock_level INT NOT NULL DEFAULT 5,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30),
  address VARCHAR(255),
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT NOT NULL,
  type ENUM('utang','payment') NOT NULL,
  product_id INT NULL,
  item_name VARCHAR(200),
  quantity INT NULL,
  amount DECIMAL(10,2) NOT NULL,
  note VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);


INSERT INTO products (name, category, price, stock, low_stock_level) VALUES
('Lucky Me Pancit Canton', 'Noodles', 16.00, 40, 10),
('Coke Mismo 290ml', 'Beverages', 20.00, 24, 8),
('Safeguard Soap', 'Toiletries', 38.00, 4, 5),
('Bear Brand Sachet', 'Beverages', 14.00, 30, 10),
('Rebisco Crackers', 'Snacks', 9.00, 3, 10),
('Datu Puti Vinegar 385ml', 'Condiments', 22.00, 12, 5),
('Marlboro Red (stick)', 'Cigarettes', 9.00, 60, 20);

INSERT INTO customers (full_name, phone, address, notes) VALUES
('Aling Nena Santos', '0917 123 4567', 'Purok 2', 'Pays every sweldo'),
('Mang Berto Reyes', '0918 222 3344', 'Purok 4', NULL),
('Ate Joy Dela Cruz', NULL, 'Purok 1', 'Suki since 2020');

INSERT INTO transactions (customer_id, type, product_id, item_name, quantity, amount, note) VALUES
(1, 'utang', 1, 'Lucky Me Pancit Canton', 5, 80.00, NULL),
(1, 'utang', 2, 'Coke Mismo 290ml', 3, 60.00, NULL),
(1, 'payment', NULL, NULL, NULL, 50.00, 'Partial payment'),
(2, 'utang', NULL, 'Bigas 2 kilo', NULL, 120.00, 'Manual entry'),
(3, 'utang', 6, 'Datu Puti Vinegar 385ml', 2, 44.00, NULL),
(3, 'payment', NULL, NULL, NULL, 44.00, 'Fully paid');
*/

USE sukilist_db;

ALTER TABLE products ADD COLUMN image_url VARCHAR(255) NULL AFTER low_stock_level;
