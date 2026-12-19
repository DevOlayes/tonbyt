CREATE TABLE IF NOT EXISTS email_import_jobs (
 id TEXT PRIMARY KEY,file_name TEXT NOT NULL,consent_source TEXT NOT NULL,total_rows INTEGER NOT NULL,
 processed INTEGER NOT NULL DEFAULT 0,imported INTEGER NOT NULL DEFAULT 0,duplicates INTEGER NOT NULL DEFAULT 0,
 invalid INTEGER NOT NULL DEFAULT 0,status TEXT NOT NULL DEFAULT 'uploading' CHECK(status IN ('uploading','completed')),
 created_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS email_import_batches (
 import_id TEXT NOT NULL REFERENCES email_import_jobs(id) ON DELETE CASCADE,batch_index INTEGER NOT NULL,
 imported INTEGER NOT NULL DEFAULT 0,duplicates INTEGER NOT NULL DEFAULT 0,invalid INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(import_id,batch_index)
);
CREATE INDEX IF NOT EXISTS idx_email_import_jobs_created ON email_import_jobs(created_at);
