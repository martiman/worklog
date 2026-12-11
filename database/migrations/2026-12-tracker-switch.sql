-- Switchable issue tracker: link template per tracker and one default tracker (used for new issues).
-- Run once (phpMyAdmin > SQL). {base} = base_url, {key} = issue key; NULL template = {base}/browse/{key}.
ALTER TABLE issue_trackers
  ADD COLUMN url_template VARCHAR(255) NULL AFTER base_url,
  ADD COLUMN is_default TINYINT(1) NOT NULL DEFAULT 0 AFTER url_template;

-- The tracker that exists today stays the default.
UPDATE issue_trackers SET is_default = 1 WHERE id = (SELECT id FROM (SELECT MIN(id) AS id FROM issue_trackers) x);

-- Register the own tracker (switching to it is done on the Trackers page, admin only):
INSERT INTO issue_trackers (name, type, base_url, url_template, is_default)
VALUES ('APS Tracker', 'aps-tracker', 'https://tracker.androsoft.cz', '{base}/#/issue/{key}', 0);
