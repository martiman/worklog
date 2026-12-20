-- Failed-login throttling (Shape auth.login_throttle): run once on existing databases BEFORE deploying the code
-- that enables it (login fails with AUTH_CONFIG_ERROR while the table is missing).
CREATE TABLE IF NOT EXISTS login_attempts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  login_key VARCHAR(190) NOT NULL,
  ip VARCHAR(45) NOT NULL,
  created_at INT NOT NULL,
  KEY ix_login_attempts_login (login_key, created_at),
  KEY ix_login_attempts_ip (ip, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
