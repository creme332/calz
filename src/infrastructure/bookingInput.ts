import type { BookingRequest } from '../domain/booking.ts';

// Checks that input is well formed and converts it for the domain.
// Booking rules (BR1 to BR5) do not belong here.

// The form in public/index.html uses the same limit.
const MAX_TEXT_LENGTH = 100;

export type ParsedBooking = { ok: true; request: BookingRequest } | { ok: false; messages: string[] };

export function parseBookingRequest(body: unknown): ParsedBooking {
  const input = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;

  const roomId = parsePositiveInteger(input.roomId);
  const title = parseText(input.title);
  const organiserName = parseText(input.organiserName);
  const attendees = parsePositiveInteger(input.attendees);
  const date = parseDate(input.date);
  const startMinute = parseTime(input.startTime);
  const endMinute = parseTime(input.endTime);

  const messages: string[] = [];
  if (roomId === undefined) messages.push('Choose a room.');
  if (title === undefined) messages.push('Enter a title.');
  else messages.push(...checkText('title', title));
  if (organiserName === undefined) messages.push('Enter the organiser name.');
  else messages.push(...checkText('organiser name', organiserName));
  if (attendees === undefined) messages.push('The number of attendees must be a whole number of at least 1.');
  if (date === undefined) messages.push('Enter a valid date (YYYY-MM-DD).');
  if (startMinute === undefined) messages.push('Enter a valid start time (HH:MM).');
  if (endMinute === undefined) messages.push('Enter a valid end time (HH:MM).');

  if (
    messages.length > 0 ||
    roomId === undefined ||
    title === undefined ||
    organiserName === undefined ||
    attendees === undefined ||
    date === undefined ||
    startMinute === undefined ||
    endMinute === undefined
  ) {
    return { ok: false, messages };
  }

  return { ok: true, request: { roomId, title, organiserName, attendees, date, startMinute, endMinute } };
}

export function parseDate(value: unknown): string | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  // An impossible date such as 2027-02-30 is either invalid or rolls over to another day.
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return undefined;
  return value;
}

// Number() alone would also accept forms such as 0x1, 1e0 and 1.0.
export function parseBookingId(value: string): number | undefined {
  return /^[1-9]\d*$/.test(value) ? Number(value) : undefined;
}

export function formatTime(minuteOfDay: number): string {
  const hours = Math.floor(minuteOfDay / 60);
  const minutes = minuteOfDay % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function parseTime(value: unknown): number | undefined {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return undefined;
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function parseText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.trim() || undefined;
}

function checkText(fieldName: string, text: string): string[] {
  if (text.length > MAX_TEXT_LENGTH) return [`The ${fieldName} must be ${MAX_TEXT_LENGTH} characters or fewer.`];
  // \p{L} and \p{N} match letters and numbers in any alphabet. This also rejects text that is only invisible characters.
  if (!/[\p{L}\p{N}]/u.test(text)) return [`The ${fieldName} must contain a letter or number.`];
  return [];
}

function parsePositiveInteger(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : undefined;
}
