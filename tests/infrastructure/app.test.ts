import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, test } from 'node:test';
import { createApp } from '../../src/infrastructure/app.ts';
import { openDatabase } from '../../src/infrastructure/database.ts';
import { SqliteBookingStore } from '../../src/infrastructure/sqliteBookingStore.ts';

const validBooking = {
  roomId: 1,
  title: 'Planning',
  organiserName: 'Sam',
  attendees: 2,
  date: '2027-01-11',
  startTime: '10:00',
  endTime: '11:00',
};

let server: Server;

beforeEach(async () => {
  const app = createApp(new SqliteBookingStore(openDatabase(':memory:')));
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
});

afterEach(() => {
  server.close();
  server.closeAllConnections();
});

async function send(method: string, path: string, body?: string) {
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : undefined };
}

function book(changes: object = {}) {
  return send('POST', '/api/bookings', JSON.stringify({ ...validBooking, ...changes }));
}

test('serves the page', async () => {
  const { port } = server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}/`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Meeting Room Booker/);
});

test('lists the rooms', async () => {
  const { status, body } = await send('GET', '/api/rooms');
  assert.equal(status, 200);
  assert.deepEqual(body[0], { id: 1, name: 'Room A', capacity: 4 });
  assert.equal(body.length, 3);
});

test('books a room, then lists it on that date', async () => {
  const created = await book();
  assert.equal(created.status, 201);
  assert.deepEqual(created.body, { ...validBooking, id: created.body.id });

  const listed = await send('GET', '/api/bookings?date=2027-01-11');
  assert.equal(listed.status, 200);
  assert.deepEqual(listed.body[0].bookings, [created.body]);
  assert.deepEqual(listed.body[1].bookings, []);
});

test('returns 422 with every broken rule', async () => {
  const { status, body } = await book({ startTime: '07:00', endTime: '12:00', attendees: 5 });
  assert.equal(status, 422);
  assert.deepEqual(body.errors.map((error: { rule: string }) => error.rule), ['BR2', 'BR3', 'BR4']);
});

test('returns 409 when the slot is taken', async () => {
  await book();
  const { status, body } = await book();
  assert.equal(status, 409);
  assert.deepEqual(body.errors, [{ rule: 'BR5', message: 'Room A is already booked during this time.' }]);
});

test('accepts only one of two identical requests sent at the same time', async () => {
  const results = await Promise.all([book(), book()]);
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
});

test('cancels a booking once and frees its slot', async () => {
  const path = `/api/bookings/${(await book()).body.id}`;
  assert.equal((await send('DELETE', path)).status, 204);
  assert.equal((await send('DELETE', path)).status, 404);
  assert.equal((await book()).status, 201);
});

test('returns 404 for an unknown room or booking', async () => {
  assert.equal((await book({ roomId: 999 })).status, 404);
  assert.equal((await send('DELETE', '/api/bookings/999')).status, 404);
  assert.equal((await send('DELETE', '/api/bookings/abc')).status, 404);
});

test('does not cancel a booking when its ID is not a plain number', async () => {
  const { id } = (await book()).body;
  for (const badId of [`0x${id}`, `${id}e0`, `${id}.0`, `0${id}`]) {
    assert.equal((await send('DELETE', `/api/bookings/${badId}`)).status, 404, badId);
  }
  const listed = await send('GET', '/api/bookings?date=2027-01-11');
  assert.equal(listed.body[0].bookings.length, 1);
});

test('reports every missing field', async () => {
  const { status, body } = await send('POST', '/api/bookings', '{}');
  assert.equal(status, 400);
  assert.equal(body.errors.length, 7);
});

const badInputs = [
  { title: '   ' },
  { organiserName: '' },
  { attendees: 0 },
  { attendees: 1.5 },
  { attendees: '2' },
  { date: '11/01/2027' },
  { date: '2027-02-30' },
  { startTime: '9:00' },
  { endTime: '24:00' },
];

for (const input of badInputs) {
  test(`returns 400 for ${JSON.stringify(input)}`, async () => {
    const { status, body } = await book(input);
    assert.equal(status, 400);
    assert.equal(body.errors.length, 1);
  });
}

for (const [field, label] of [['title', 'title'], ['organiserName', 'organiser name']]) {
  test(`${field}: allows exactly 100 characters`, async () => {
    assert.equal((await book({ [field]: 'a'.repeat(100) })).status, 201);
  });

  test(`${field}: rejects 101 characters`, async () => {
    const { status, body } = await book({ [field]: 'a'.repeat(101) });
    assert.equal(status, 400);
    assert.deepEqual(body.errors, [{ message: `The ${label} must be 100 characters or fewer.` }]);
  });

  test(`${field}: rejects text without a letter or number`, async () => {
    // \u200B is a zero-width space, which trim() does not remove.
    for (const text of ['---', '\u200B']) {
      const { status, body } = await book({ [field]: text });
      assert.equal(status, 400);
      assert.deepEqual(body.errors, [{ message: `The ${label} must contain a letter or number.` }]);
    }
  });

  test(`${field}: allows letters and numbers from any alphabet`, async () => {
    for (const [index, text] of ['会議', 'Zoë', "O'Brien", '4'].entries()) {
      const { status, body } = await book({ [field]: text, date: `2027-02-0${index + 1}` });
      assert.equal(status, 201, text);
      assert.equal(body[field], text);
    }
  });
}

test('returns 400 for a missing or invalid list date', async () => {
  assert.equal((await send('GET', '/api/bookings')).status, 400);
  assert.equal((await send('GET', '/api/bookings?date=2027-13-01')).status, 400);
});

test('returns 400 for malformed JSON', async () => {
  const { status, body } = await send('POST', '/api/bookings', '{"title":');
  assert.equal(status, 400);
  assert.deepEqual(body, { errors: [{ message: 'The request could not be read.' }] });
});
