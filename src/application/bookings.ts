import { checkBookingRules, type Booking, type BookingRequest, type Room, type RuleViolation } from '../domain/booking.ts';

// What the use cases need from storage. Defined here so that this layer does
// not depend on SQLite.
export interface BookingStore {
  listRooms(): Room[];
  findRoom(roomId: number): Room | undefined;
  // Must check for overlaps and save atomically. Returns undefined if the slot is taken.
  insertIfFree(request: BookingRequest): Booking | undefined;
  listActiveBookings(date: string): Booking[];
  // Returns false if the booking does not exist or is already cancelled.
  cancel(bookingId: number): boolean;
}

export type BookRoomResult =
  | { status: 'booked'; booking: Booking }
  | { status: 'rejected'; violations: RuleViolation[] }
  | { status: 'room-not-found' };

export type RoomBookings = {
  room: Room;
  bookings: Booking[];
};

export function bookRoom(store: BookingStore, request: BookingRequest): BookRoomResult {
  const room = store.findRoom(request.roomId);
  if (!room) return { status: 'room-not-found' };

  const violations = checkBookingRules(request, room);
  if (violations.length > 0) return { status: 'rejected', violations };

  const booking = store.insertIfFree(request);
  if (!booking) {
    const message = `${room.name} is already booked during this time.`;
    return { status: 'rejected', violations: [{ rule: 'BR5', message }] };
  }

  return { status: 'booked', booking };
}

export function cancelBooking(store: BookingStore, bookingId: number): boolean {
  return store.cancel(bookingId);
}

export function listRooms(store: BookingStore): Room[] {
  return store.listRooms();
}

// Includes rooms with no bookings, so the user can see that they are free.
export function listBookings(store: BookingStore, date: string): RoomBookings[] {
  const bookings = store.listActiveBookings(date);
  return store.listRooms().map((room) => ({
    room,
    bookings: bookings.filter((booking) => booking.roomId === room.id),
  }));
}
