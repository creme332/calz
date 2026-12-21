import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import type { Booking, BookingRequest } from '../../src/domain/booking.ts';
import { openDatabase } from '../../src/infrastructure/database.ts';
import { SqliteBookingStore } from '../../src/infrastructure/sqliteBookingStore.ts';

const ROOM_A = 1;
const ROOM_B = 2;
const DATE = '2027-01-11';

let store: SqliteBookingStore;
let existing: Booking;

// Every test starts with Room A booked from 10:00 to 11:00.
beforeEach(() => {
  store = new SqliteBookingStore(openDatabase(':memory:'));
  const booking = store.insertIfFree(request(ROOM_A, at(10), at(11)));
  assert.ok(booking);
  existing = booking;
});

function at(hour: number, minute = 0): number {
  return hour * 60 + minute;
}

function request(roomId: number, startMinute: number, endMinute: number, date = DATE): BookingRequest {
  return { roomId, title: 'Planning', organiserName: 'Sam', attendees: 2, date, startMinute, endMinute };
}

test('BR5 case 1: allows a booking that ends when the existing one starts', () => {
  assert.ok(store.insertIfFree(request(ROOM_A, at(9), at(10))));
});

test('BR5 case 2: allows a booking that starts when the existing one ends', () => {
  assert.ok(store.insertIfFree(request(ROOM_A, at(11), at(11, 30))));
});

test('BR5 case 3: rejects an overlap with the start of the existing booking', () => {
  assert.equal(store.insertIfFree(request(ROOM_A, at(9, 30), at(10, 15))), undefined);
});

test('BR5 case 4: rejects a booking inside the existing one', () => {
  assert.equal(store.insertIfFree(request(ROOM_A, at(10, 30), at(10, 45))), undefined);
});

test('BR5 case 5: rejects a booking that surrounds the existing one', () => {
  assert.equal(store.insertIfFree(request(ROOM_A, at(9), at(12))), undefined);
});

test('BR5 case 6: allows the same time in another room', () => {
  assert.ok(store.insertIfFree(request(ROOM_B, at(10), at(11))));
});

test('BR5 case 7: allows the same slot after the existing booking is cancelled', () => {
  assert.equal(store.cancel(existing.id), true);
  assert.ok(store.insertIfFree(request(ROOM_A, at(10), at(11))));
});

test('BR5: rejects the same slot while the existing booking is active', () => {
  assert.equal(store.insertIfFree(request(ROOM_A, at(10), at(11))), undefined);
});

test('BR5: allows the same room and time on another date', () => {
  assert.ok(store.insertIfFree(request(ROOM_A, at(10), at(11), '2027-01-12')));
});

test('a rejected booking is not saved', () => {
  store.insertIfFree(request(ROOM_A, at(9), at(12)));
  assert.equal(store.listActiveBookings(DATE).length, 1);
});

test('lists the active bookings for the chosen date only', () => {
  store.insertIfFree(request(ROOM_A, at(10), at(11), '2027-01-12'));
  // Spread because SQLite rows have no prototype, which a strict comparison rejects.
  const bookings = store.listActiveBookings(DATE).map((booking) => ({ ...booking }));
  assert.deepEqual(bookings, [existing]);
});

test('does not list a cancelled booking', () => {
  store.cancel(existing.id);
  assert.deepEqual(store.listActiveBookings(DATE), []);
});

test('cancel returns false for an unknown or already cancelled booking', () => {
  assert.equal(store.cancel(999), false);
  assert.equal(store.cancel(existing.id), true);
  assert.equal(store.cancel(existing.id), false);
});

test('seeds 3 rooms', () => {
  assert.equal(store.listRooms().length, 3);
  assert.equal(store.findRoom(ROOM_A)?.name, 'Room A');
  assert.equal(store.findRoom(999), undefined);
});
