export type Room = {
  id: number;
  name: string;
  capacity: number;
};

// Times are minutes since midnight in office local time, so 10:00 is 600.
// A booking has a single date, so it can never span two days (part of BR3).
export type BookingRequest = {
  roomId: number;
  title: string;
  organiserName: string;
  attendees: number;
  date: string; // YYYY-MM-DD
  startMinute: number;
  endMinute: number;
};

export type Booking = BookingRequest & { id: number };

export type RuleViolation = {
  rule: 'BR1' | 'BR2' | 'BR3' | 'BR4' | 'BR5';
  message: string;
};

// BR2
const MIN_DURATION_MINUTES = 15;
const MAX_DURATION_MINUTES = 4 * 60;

// BR3, as minutes since midnight
const OPENING_MINUTE = 8 * 60;
const CLOSING_MINUTE = 19 * 60;

// Checks BR1 to BR4 and returns every broken rule. An empty list means valid.
// BR5 depends on other bookings, so it is enforced when the booking is saved.
export function checkBookingRules(request: BookingRequest, room: Room): RuleViolation[] {
  const violations: RuleViolation[] = [];
  const { startMinute, endMinute, attendees } = request;
  const duration = endMinute - startMinute;

  if (duration <= 0) {
    violations.push({ rule: 'BR1', message: 'The end time must be after the start time.' });
  } else if (duration < MIN_DURATION_MINUTES || duration > MAX_DURATION_MINUTES) {
    // Only checked when BR1 passes: a negative duration is not "too short".
    violations.push({ rule: 'BR2', message: 'A booking must last between 15 minutes and 4 hours.' });
  }

  if (startMinute < OPENING_MINUTE || endMinute > CLOSING_MINUTE) {
    violations.push({ rule: 'BR3', message: 'A booking must be between 08:00 and 19:00.' });
  }

  if (attendees > room.capacity) {
    violations.push({ rule: 'BR4', message: `${room.name} holds at most ${room.capacity} people.` });
  }

  return violations;
}
