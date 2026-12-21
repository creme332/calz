import type { DatabaseSync } from 'node:sqlite';
import type { BookingStore } from '../application/bookings.ts';
import type { Booking, BookingRequest, Room } from '../domain/booking.ts';

export class SqliteBookingStore implements BookingStore {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  listRooms(): Room[] {
    return this.db.prepare('SELECT id, name, capacity FROM rooms ORDER BY name').all() as Room[];
  }

  findRoom(roomId: number): Room | undefined {
    return this.db.prepare('SELECT id, name, capacity FROM rooms WHERE id = ?').get(roomId) as Room | undefined;
  }

  // Enforces BR5. Checking and inserting in one statement leaves no gap in
  // which another request could take the slot. Returns undefined if it is taken.
  insertIfFree(request: BookingRequest): Booking | undefined {
    const result = this.db
      .prepare(
        `INSERT INTO bookings
           (room_id, title, organiser_name, attendees, date, start_minute, end_minute)
         SELECT :roomId, :title, :organiserName, :attendees, :date, :startMinute, :endMinute
         WHERE NOT EXISTS (
           SELECT 1 FROM bookings
           WHERE room_id = :roomId
             AND date = :date
             AND cancelled_at IS NULL
             AND :startMinute < end_minute
             AND :endMinute > start_minute
         )`,
      )
      .run(request);

    if (result.changes === 0) return undefined;
    return { ...request, id: Number(result.lastInsertRowid) };
  }

  listActiveBookings(date: string): Booking[] {
    return this.db
      .prepare(
        `SELECT id, room_id AS roomId, title, organiser_name AS organiserName, attendees, date,
                start_minute AS startMinute, end_minute AS endMinute
         FROM bookings
         WHERE date = ? AND cancelled_at IS NULL
         ORDER BY room_id, start_minute`,
      )
      .all(date) as Booking[];
  }

  // Returns false if the booking does not exist or is already cancelled.
  cancel(bookingId: number): boolean {
    const result = this.db
      .prepare('UPDATE bookings SET cancelled_at = ? WHERE id = ? AND cancelled_at IS NULL')
      .run(new Date().toISOString(), bookingId);
    return result.changes === 1;
  }
}
