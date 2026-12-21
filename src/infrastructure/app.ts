import { fileURLToPath } from 'node:url';
import express, { type ErrorRequestHandler, type Express } from 'express';
import { bookRoom, cancelBooking, listBookings, listRooms, type BookingStore } from '../application/bookings.ts';
import type { Booking } from '../domain/booking.ts';
import { formatTime, parseBookingId, parseBookingRequest, parseDate } from './bookingInput.ts';

const PUBLIC_FOLDER = fileURLToPath(new URL('../../public', import.meta.url));

export function createApp(store: BookingStore): Express {
  const app = express();
  app.use(express.static(PUBLIC_FOLDER));
  app.use(express.json());

  app.get('/api/rooms', (_req, res) => {
    res.json(listRooms(store));
  });

  app.get('/api/bookings', (req, res) => {
    const date = parseDate(req.query.date);
    if (date === undefined) {
      res.status(400).json(errorBody('Enter a valid date (YYYY-MM-DD).'));
      return;
    }
    res.json(listBookings(store, date).map(({ room, bookings }) => ({ room, bookings: bookings.map(toJson) })));
  });

  app.post('/api/bookings', (req, res) => {
    const input = parseBookingRequest(req.body);
    if (!input.ok) {
      res.status(400).json(errorBody(...input.messages));
      return;
    }

    const result = bookRoom(store, input.request);
    switch (result.status) {
      case 'booked':
        res.status(201).json(toJson(result.booking));
        break;
      case 'room-not-found':
        res.status(404).json(errorBody('This room does not exist.'));
        break;
      case 'rejected': {
        // 409: the slot is taken (BR5). 422: the booking itself is not allowed (BR1 to BR4).
        const slotTaken = result.violations.some((violation) => violation.rule === 'BR5');
        res.status(slotTaken ? 409 : 422).json({ errors: result.violations });
        break;
      }
    }
  });

  app.delete('/api/bookings/:id', (req, res) => {
    const id = parseBookingId(req.params.id);
    if (id !== undefined && cancelBooking(store, id)) {
      res.status(204).end();
    } else {
      res.status(404).json(errorBody('This booking does not exist or is already cancelled.'));
    }
  });

  app.use(handleError);
  return app;
}

function errorBody(...messages: string[]) {
  return { errors: messages.map((message) => ({ message })) };
}

// The API uses HH:MM; minutes since midnight stay internal.
function toJson({ startMinute, endMinute, ...booking }: Booking) {
  return { ...booking, startTime: formatTime(startMinute), endTime: formatTime(endMinute) };
}

// Express recognises an error handler by its four parameters, so _next must stay.
const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  // express.json() sets a 4xx status when the body cannot be read, for example malformed JSON.
  if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json(errorBody('The request could not be read.'));
    return;
  }
  console.error(error);
  res.status(500).json(errorBody('Something went wrong. Please try again.'));
};
