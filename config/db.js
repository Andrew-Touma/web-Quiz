import sqlite3 from "sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DB_PATH
  ? path.resolve(process.cwd(), process.env.DB_PATH)
  : path.join(__dirname, "workshops.db");

let dbInstance = null;

export function connectDb() {
  if (dbInstance) {
    return dbInstance;
  }

  const sqlite = sqlite3.verbose();
  dbInstance = new sqlite.Database(dbPath, (err) => {
    if (err) {
      console.error("Failed to connect to SQLite database:", err.message);
    } else {
      console.log("Connected to SQLite database at:", dbPath);
    }
  });

  dbInstance.serialize(() => {
    dbInstance.run("PRAGMA foreign_keys = ON;");

    dbInstance.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        workshop_id INTEGER,
        workshop_name TEXT
      )
    `);

    dbInstance.run(`
      CREATE TABLE IF NOT EXISTS workshopDetails (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        workshop TEXT NOT NULL,
        room TEXT NOT NULL,
        capacity INTEGER NOT NULL CHECK (capacity >= 0)
      )
    `);

    dbInstance.run(`
      CREATE TABLE IF NOT EXISTS seatReservations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        workshop_id INTEGER NOT NULL,
        workshop_name TEXT NOT NULL,
        username TEXT NOT NULL,
        reserved_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (workshop_id) REFERENCES workshopDetails(id)
      )
    `);

    dbInstance.get("SELECT COUNT(*) AS count FROM workshopDetails", (err, row) => {
      if (err) {
        console.error("Error checking workshopDetails:", err.message);
        return;
      }
      if (row && row.count === 0) {
        const seedStmt = dbInstance.prepare(
          "INSERT INTO workshopDetails (id, workshop, room, capacity) VALUES (?, ?, ?, ?)"
        );
        seedStmt.run(1, "Podcast Recording Studio", "A", 2);
        seedStmt.run(2, "Portrait Photography Lab", "2", 1);
        seedStmt.run(3, "Digital Illustration Lab", "4", 0);
        seedStmt.finalize((finalizeErr) => {
          if (finalizeErr) {
            console.error("Error seeding workshops:", finalizeErr.message);
          } else {
            console.log("Seeded starter workshops into workshopDetails.");
          }
        });
      }
    });
  });

  return dbInstance;
}

export default connectDb;
