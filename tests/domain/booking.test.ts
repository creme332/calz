import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkBookingRules, type BookingRequest, type Room } from '../../src/domain/booking.ts';

const room: Room = { id: 1, name: 'Room A', capacity: 4 };

const validRequest: BookingRequest = {
  roomId: 1,
  title: 'Planning',
  organiserName: 'Sam',
  attendees: 2,
  date: '2027-01-11',
  startMinute: at(10),
  endMinute: at(11),
};

function at(hour: number, minute = 0): number {
  return hour * 60 + minute;
}

function brokenRules(changes: Partial<BookingRequest>): string[] {
  return checkBookingRules({ ...validRequest, ...changes }, room).map((violation) => violation.rule);
}

test('a valid booking breaks no rules', () => {
  assert.deepEqual(brokenRules({}), []);
});

test('BR1: rejects an end time before the start time', () => {
  assert.deepEqual(brokenRules({ startMinute: at(11), endMinute: at(10) }), ['BR1']);
});

test('BR1: rejects an end time equal to the start time', () => {
  assert.deepEqual(brokenRules({ startMinute: at(10), endMinute: at(10) }), ['BR1']);
});

test('BR2: rejects 14 minutes', () => {
  assert.deepEqual(brokenRules({ startMinute: at(10), endMinute: at(10, 14) }), ['BR2']);
});

test('BR2: allows exactly 15 minutes', () => {
  assert.deepEqual(brokenRules({ startMinute: at(10), endMinute: at(10, 15) }), []);
});

test('BR2: allows exactly 4 hours', () => {
  assert.deepEqual(brokenRules({ startMinute: at(10), endMinute: at(14) }), []);
});

test('BR2: rejects 4 hours and 1 minute', () => {
  assert.deepEqual(brokenRules({ startMinute: at(10), endMinute: at(14, 1) }), ['BR2']);
});

test('BR3: allows a start at exactly 08:00', () => {
  assert.deepEqual(brokenRules({ startMinute: at(8), endMinute: at(9) }), []);
});

test('BR3: rejects a start at 07:59', () => {
  assert.deepEqual(brokenRules({ startMinute: at(7, 59), endMinute: at(9) }), ['BR3']);
});

test('BR3: allows an end at exactly 19:00', () => {
  assert.deepEqual(brokenRules({ startMinute: at(18), endMinute: at(19) }), []);
});

test('BR3: rejects an end at 19:01', () => {
  assert.deepEqual(brokenRules({ startMinute: at(18), endMinute: at(19, 1) }), ['BR3']);
});

test('BR4: allows exactly the room capacity', () => {
  assert.deepEqual(brokenRules({ attendees: 4 }), []);
});

test('BR4: rejects one more than the room capacity', () => {
  assert.deepEqual(brokenRules({ attendees: 5 }), ['BR4']);
});

test('returns every broken rule together', () => {
  assert.deepEqual(brokenRules({ startMinute: at(7), endMinute: at(12), attendees: 5 }), ['BR2', 'BR3', 'BR4']);
});
