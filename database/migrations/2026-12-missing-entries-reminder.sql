-- Reminder about missing worklog entries (Shape Notify). Opt-in per user: nobody gets mail until they enter an address
-- in the profile menu (Upozornění e-mailem). Run once in the database administration.
ALTER TABLE users ADD COLUMN notify_email VARCHAR(190) NULL AFTER is_active;

CREATE TABLE IF NOT EXISTS notification_outbox (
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
