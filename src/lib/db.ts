import "server-only";
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { config } from "./config";

/**
 * Versioned, forward-only migrations. Append new entries; never edit old ones.
 * `user_version` pragma tracks what has been applied.
 */
const MIGRATIONS: string[] = [
  /* 1 — initial schema */ `
  CREATE TABLE jobs (
    id                INTEGER PRIMARY KEY,
    source            TEXT    NOT NULL,
    external_id       TEXT    NOT NULL,
    fingerprint       TEXT    NOT NULL,
    title             TEXT    NOT NULL,
    company           TEXT    NOT NULL,
    company_logo      TEXT,
    location          TEXT    NOT NULL DEFAULT '',
    remote            INTEGER NOT NULL DEFAULT 0,
    job_type          TEXT,
    salary            TEXT,
    tags              TEXT    NOT NULL DEFAULT '[]',
    url               TEXT    NOT NULL,
    description       TEXT    NOT NULL DEFAULT '',
    posted_at         TEXT    NOT NULL,
    scraped_at        TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    status            TEXT    NOT NULL DEFAULT 'new'
                      CHECK (status IN ('new','saved','applied','interview','offer','rejected')),
    status_updated_at TEXT,
    notes             TEXT    NOT NULL DEFAULT '',
    match_score       INTEGER,
    match_json        TEXT,
    matched_at        TEXT,
    UNIQUE (source, external_id)
  );
  CREATE UNIQUE INDEX jobs_fingerprint ON jobs (fingerprint);
  CREATE INDEX jobs_posted_at  ON jobs (posted_at DESC);
  CREATE INDEX jobs_status     ON jobs (status);
  CREATE INDEX jobs_match      ON jobs (match_score DESC);

  CREATE TABLE documents (
    id         INTEGER PRIMARY KEY,
    job_id     INTEGER NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
    kind       TEXT    NOT NULL CHECK (kind IN ('cv','cover_letter')),
    content    TEXT    NOT NULL,
    created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE (job_id, kind)
  );

  CREATE TABLE profile (
    id         INTEGER PRIMARY KEY CHECK (id = 1),
    full_name  TEXT NOT NULL DEFAULT '',
    headline   TEXT NOT NULL DEFAULT '',
    email      TEXT NOT NULL DEFAULT '',
    phone      TEXT NOT NULL DEFAULT '',
    location   TEXT NOT NULL DEFAULT '',
    links      TEXT NOT NULL DEFAULT '',
    cv_text    TEXT NOT NULL DEFAULT '',
    keywords   TEXT NOT NULL DEFAULT '["react","node","typescript"]',
    updated_at TEXT
  );
  INSERT INTO profile (id) VALUES (1);

  CREATE TABLE scrape_runs (
    id          INTEGER PRIMARY KEY,
    started_at  TEXT NOT NULL,
    finished_at TEXT NOT NULL,
    found       INTEGER NOT NULL,
    inserted    INTEGER NOT NULL,
    errors      TEXT NOT NULL DEFAULT '[]'
  );
  `,
];

function migrate(db: Database.Database) {
  const current = db.pragma("user_version", { simple: true }) as number;
  for (let v = current; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v]);
      db.pragma(`user_version = ${v + 1}`);
    })();
  }
}

function open(): Database.Database {
  // The path comes from env at runtime; tell the bundler not to trace the whole project for it.
  const file = resolve(/*turbopackIgnore: true*/ process.cwd(), config.databasePath);
  mkdirSync(dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  migrate(db);
  return db;
}

// Survive Next.js dev hot-reloads without leaking file handles.
const globalForDb = globalThis as unknown as { __jobpilotDb?: Database.Database };

export function getDb(): Database.Database {
  globalForDb.__jobpilotDb ??= open();
  return globalForDb.__jobpilotDb;
}
