-- Worklog schema (MySQL 8 / MariaDB, InnoDB, utf8mb4).
-- mysql -u USER -p DBNAME < database/schema.sql

-- Login users. `email` holds the login name (e.g. "jan.novak"); Shape's login field is called "email".
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(200) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'user',       -- 'user' | 'admin'
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  notify_email VARCHAR(190) NULL,                 -- address for the missing-entries reminder; NULL/empty = reminder off (opt-in)
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE refresh_tokens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  token_hash VARCHAR(255) NOT NULL UNIQUE,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  replaced_by_token_id INT NULL,
  last_used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Where issues live (Jira now, anything else later).
CREATE TABLE issue_trackers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,              -- e.g. 'Jira Trafin'
  type VARCHAR(30) NOT NULL DEFAULT 'jira',       -- 'jira' | 'other'
  base_url VARCHAR(255) NULL,                     -- e.g. https://firma.atlassian.net
  url_template VARCHAR(255) NULL,                 -- issue link, {base} and {key}; NULL = {base}/browse/{key}
  is_default TINYINT(1) NOT NULL DEFAULT 0        -- the tracker new issues go to (exactly one)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- What the time is reported against (reporting dimension).
CREATE TABLE projects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(30) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Local reference to a ticket in an external tracker.
CREATE TABLE issues (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tracker_id INT NOT NULL,
  project_id INT NULL,
  external_key VARCHAR(50) NOT NULL,              -- e.g. 'APS-123'
  title VARCHAR(500) NULL,
  UNIQUE KEY uq_issue_tracker_key (tracker_id, external_key),
  CONSTRAINT fk_issues_tracker FOREIGN KEY (tracker_id) REFERENCES issue_trackers(id),
  CONSTRAINT fk_issues_project FOREIGN KEY (project_id) REFERENCES projects(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One logged block of work.
CREATE TABLE worklogs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  issue_id INT NULL,                              -- NULL = work without a ticket
  project_id INT NULL,                            -- use when there is no issue
  started_at DATETIME NOT NULL,
  seconds INT NOT NULL,
  description VARCHAR(1000) NULL,
  external_id VARCHAR(50) NULL,                   -- worklog id in the tracker once uploaded
  synced_at DATETIME NULL,                        -- NULL = not uploaded yet
  created_at DATETIME NULL,
  created_by INT NULL,
  updated_at DATETIME NULL,
  updated_by INT NULL,
  CONSTRAINT fk_worklogs_user    FOREIGN KEY (user_id)    REFERENCES users(id),
  CONSTRAINT fk_worklogs_issue   FOREIGN KEY (issue_id)   REFERENCES issues(id),
  CONSTRAINT fk_worklogs_project FOREIGN KEY (project_id) REFERENCES projects(id),
  INDEX idx_worklogs_user_started (user_id, started_at),
  INDEX idx_worklogs_issue (issue_id),
  INDEX idx_worklogs_project_started (project_id, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Hourly rates per user (with history); see migrations/2026-11-user-rates.sql
CREATE TABLE user_rates (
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

-- Failed-login throttling (Shape auth.login_throttle, enabled in config/database.php); see migrations/2026-12-login-throttle.sql
CREATE TABLE login_attempts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  login_key VARCHAR(190) NOT NULL,
  ip VARCHAR(45) NOT NULL,
  created_at INT NOT NULL,
  KEY ix_login_attempts_login (login_key, created_at),
  KEY ix_login_attempts_ip (ip, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Queue of e-mail notifications (Shape Notify); see migrations/2026-12-missing-entries-reminder.sql
CREATE TABLE notification_outbox (
  id          BIGINT AUTO_INCREMENT PRIMARY KEY,
  rule        VARCHAR(64)  NOT NULL,
  recipient   VARCHAR(190) NOT NULL,
  dedupe_key  CHAR(64)     NOT NULL,
  subject     VARCHAR(255) NOT NULL,
  body_text   TEXT NOT NULL,
  body_html   TEXT NULL,
  status      VARCHAR(16)  NOT NULL DEFAULT 'pending',
  attempts    INT NOT NULL DEFAULT 0,
  last_error  TEXT NULL,
  created_at  DATETIME NOT NULL,
  sent_at     DATETIME NULL,
  INDEX idx_outbox_dedupe (rule, recipient, dedupe_key, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
