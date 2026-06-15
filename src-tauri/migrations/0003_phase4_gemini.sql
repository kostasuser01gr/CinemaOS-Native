CREATE TABLE IF NOT EXISTS credential_status (
  service          TEXT PRIMARY KEY,
  key_exists       INTEGER NOT NULL DEFAULT 0,
  status           TEXT NOT NULL DEFAULT 'missing',
  last_tested      TEXT,
  available_models TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS ai_debug_responses (
  id          TEXT PRIMARY KEY,
  project_id  TEXT,
  action      TEXT NOT NULL,
  response    TEXT NOT NULL,
  error       TEXT NOT NULL,
  at          TEXT NOT NULL
);

INSERT OR IGNORE INTO credential_status
  (service,key_exists,status,last_tested,available_models)
VALUES ('gemini',0,'missing',NULL,'[]');

DELETE FROM api_route_status WHERE route IN ('gemini','image','veo');
INSERT OR IGNORE INTO api_route_status
  (route,model_id,status,detail,last_error,checked_at)
VALUES
  ('gemini_text',NULL,'unknown','Not tested',NULL,NULL),
  ('gemini_structured_json',NULL,'unknown','Not tested',NULL,NULL),
  ('gemini_image',NULL,'manual_fallback','Manual import available',NULL,NULL),
  ('veo_video',NULL,'manual_fallback','Manual import available',NULL,NULL);
