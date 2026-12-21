import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { bookRoom, cancelBooking, listBookings, listRooms, type BookingStore } from '../../src/application/bookings.ts';
import type { BookingRequest } from '../../src/domain/booking.ts';
import { openDatabase } from '../../src/infrastructure/database.ts';
import { SqliteBookingStore } from '../../src/infrastructure/sqliteBookingStore.ts';

const DATE = '2027-01-11';

// Room A holds 4 people.
const validRequest: BookingRequest = {
  roomId: 1,
  title: 'Planning',
  organiserName: 'Sam',
  attendees: 2,
  date: DATE,
  startMinute: 10 * 60,
  endMinute: 11 * 60,
};

let store: BookingStore;

beforeEach(() => {
  store = new SqliteBookingStore(openDatabase(':memory:'));
});

function book(changes: Partial<BookingRequest> = {}) {
  return bookRoom(store, { ...validRequest, ...changes });
}

function brokenRules(result: ReturnType<typeof bookRoom>): string[] {
  assert.ok(result.status === 'rejected');
  return result.violations.map((violation) => violation.rule);
}

function savedTitles(): string[] {
  return store.listActiveBookings(DATE).map((booking) => booking.title);
}

test('books a free room and saves the booking', () => {
  const result = book();
  assert.ok(result.status === 'booked');
  assert.deepEqual(result.booking, { ...validRequest, id: result.booking.id });
  assert.deepEqual(savedTitles(), ['Planning']);
});

test('returns every broken rule and saves nothing', () => {
  const result = book({ startMinute: 7 * 60, endMinute: 12 * 60, attendees: 5 });
  assert.deepEqual(brokenRules(result), ['BR2', 'BR3', 'BR4']);
  assert.deepEqual(savedTitles(), []);
});

test('reports a taken slot as BR5 and keeps the first booking', () => {
  book({ title: 'First' });
  assert.deepEqual(brokenRules(book({ title: 'Second' })), ['BR5']);
  assert.deepEqual(savedTitles(), ['First']);
});

test('reports an unknown room', () => {
  assert.deepEqual(book({ roomId: 999 }), { status: 'room-not-found' });
});

test('a cancelled slot can be booked again', () => {
  const first = book();
  assert.ok(first.status === 'booked');
  assert.equal(cancelBooking(store, first.booking.id), true);
  assert.equal(book().status, 'booked');
});

test('cancelling an unknown booking returns false', () => {
  assert.equal(cancelBooking(store, 999), false);
});

test('lists each room with its own bookings, including empty rooms', () => {
  book({ roomId: 1, title: 'In A' });
  book({ roomId: 2, title: 'In B' });
  const summary = listBookings(store, DATE).map(({ room, bookings }) => [room.name, bookings.map((b) => b.title)]);
  assert.deepEqual(summary, [['Room A', ['In A']], ['Room B', ['In B']], ['Room C', []]]);
});

test('lists the rooms', () => {
  assert.deepEqual(listRooms(store).map((room) => room.name), ['Room A', 'Room B', 'Room C']);
});
