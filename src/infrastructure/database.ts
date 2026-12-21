import { DatabaseSync } from 'node:sqlite';

// Safe to run on every start: existing tables and rooms are left alone.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    capacity INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY,
    room_id INTEGER NOT NULL REFERENCES rooms (id),
    title TEXT NOT NULL,
    organiser_name TEXT NOT NULL,
    attendees INTEGER NOT NULL,
    date TEXT NOT NULL,            -- YYYY-MM-DD
    start_minute INTEGER NOT NULL, -- minutes since midnight
    end_minute INTEGER NOT NULL,
    cancelled_at TEXT              -- UTC timestamp, NULL while active
  );

  -- Serves the daily list and the overlap check (BR5).
  CREATE INDEX IF NOT EXISTS bookings_by_date_and_room
    ON bookings (date, room_id, start_minute)
    WHERE cancelled_at IS NULL;

  INSERT OR IGNORE INTO rooms (id, name, capacity) VALUES
    (1, 'Room A', 4),
    (2, 'Room B', 8),
    (3, 'Room C', 12);
`;

// Pass ':memory:' for a temporary database, as the tests do.
export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  // Wait up to 5 seconds if another process is writing, instead of failing at once.
  db.exec('PRAGMA busy_timeout = 5000');
  db.exec(SCHEMA);
  return db;
}
