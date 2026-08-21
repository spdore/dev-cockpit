import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { runMigrations } from "@/lib/db-migrations";

const DATA_DIR = process.env.DEVCOCKPIT_DATA_DIR
  ? path.resolve(process.env.DEVCOCKPIT_DATA_DIR)
  : path.join(process.cwd(), "database");
const DB_PATH = process.env.DEVCOCKPIT_DB_PATH
  ? path.resolve(process.env.DEVCOCKPIT_DB_PATH)
  : path.join(DATA_DIR, "dev-cockpit.db");
const SCHEMA_PATH = path.join(process.cwd(), "database", "schema.sql");

const globalForDb = globalThis as unknown as { _db: Database.Database };

export const db: Database.Database =
  globalForDb._db ??
  (() => {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    const database = new Database(DB_PATH);
    database.pragma("busy_timeout = 5000");
    initFromSchemaFile(database);
    runMigrations(database);
    return database;
  })();

if (process.env.NODE_ENV !== "production") globalForDb._db = db;

/** Execute schema.sql — idempotent, safe for existing databases. */
function initFromSchemaFile(database: Database.Database) {
  if (!fs.existsSync(SCHEMA_PATH)) {
    console.warn("[DB] schema.sql not found, skipping schema init");
    return;
  }
  const sql = fs.readFileSync(SCHEMA_PATH, "utf-8");
  database.exec(sql);
}
