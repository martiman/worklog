-- Hourly rates per user with history: a worklog is costed with the rate whose valid_from
-- is the latest one on or before the worklog's date. Run once (phpMyAdmin > SQL).
CREATE TABLE IF NOT EXISTS user_rates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  hourly_rate DECIMAL(10,2) NOT NULL,
  valid_from DATE NOT NULL,
  created_at DATETIME NULL,
  created_by INT NULL,
  updated_at DATETIME NULL,
  updated_by INT NULL,
  UNIQUE KEY uq_user_rates_user_from (user_id, valid_from),
  CONSTRAINT fk_user_rates_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
