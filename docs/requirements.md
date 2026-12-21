# Meeting Room Booker: Requirements

Source: take-home assignment brief dated 18 December 2026.

## Context

An office has a few meeting rooms and keeps getting double-booked. The goal is a small web app where people can book a room and see what is already booked.

The assignment is deliberately small. How the solution is thought through and structured matters more than how much is built.

## Functional requirements

### FR1. Rooms

- Seed 3 rooms, each with a name and a capacity.
- No screens are needed to manage rooms.

### FR2. Book a room

A form with these fields:

- Room
- Title
- Organiser name
- Number of attendees
- Date
- Start time
- End time

### FR3. See bookings

- For a chosen date, show each room's bookings.
- A simple list per room is enough.

### FR4. Cancel a booking

- A user can cancel an existing booking.
- A cancelled booking no longer blocks its time slot.

### FR5. Booking rules

The rules are checked on the server, and the UI shows a clear error message when one is broken.

| ID | Rule |
| --- | --- |
| BR1 | The end time is after the start time. |
| BR2 | The booking lasts between 15 minutes and 4 hours. |
| BR3 | The booking sits between 08:00 and 19:00 on a single day. |
| BR4 | The number of attendees does not exceed the room's capacity. |
| BR5 | Bookings in the same room do not overlap. Back-to-back is fine: one booking can end at 10:00 and the next start at 10:00. |

### FR6. Tests

- The booking rules are covered by automated tests, including the overlap cases below.

## Overlap test cases (BR5)

Given that Room A already has a booking from 10:00 to 11:00:

| # | New booking | Expected |
| --- | --- | --- |
| 1 | Room A, 09:00 to 10:00 | Allowed |
| 2 | Room A, 11:00 to 11:30 | Allowed |
| 3 | Room A, 09:30 to 10:15 | Rejected |
| 4 | Room A, 10:30 to 10:45 | Rejected |
| 5 | Room A, 09:00 to 12:00 | Rejected |
| 6 | Room B, 10:00 to 11:00 | Allowed |
| 7 | Room A, 10:00 to 11:00, after the existing booking is cancelled | Allowed |

## Technical constraints

- Any stack, with a frontend and a backend API.
- Any database, including SQLite. An in-memory store is acceptable if the tradeoff is explained.
- Styling does not matter.

## Out of scope

- Room management screens.
- Weekly recurring bookings. These are a README design question only; no code is needed.

## Deliverables

The README must contain:

- [ ] How to run the app
- [ ] Design notes answering the three questions below, in a few sentences each
- [ ] Known issues
- [ ] Assumptions made where the brief was unclear
- [ ] What would be done next, if the work stops at the 5-hour limit
- [ ] AI usage note: what AI was used for, and anywhere it was corrected

### Design questions

1. How is the code organised, and where do the booking rules live? Why there?
2. What would happen if two people booked the same slot at the same moment? How would you prevent a double booking?
3. How would you add weekly recurring bookings? Describe the changes to the data and the logic.

## Working constraints

- **Effort:** about 3 to 4 hours, stopping at 5.
- **Deadline:** 4 calendar days from receipt of the brief.
- **AI assistants:** any may be used, but the author must understand everything submitted, and be able to explain the code and make a small change to it live.
