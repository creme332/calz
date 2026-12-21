# Data model

calz stores its data in two SQLite tables: `rooms` and `bookings`. The schema is defined in [`src/infrastructure/database.ts`](../src/infrastructure/database.ts). For the booking rules (BR1 to BR5), see [requirements.md](requirements.md).

```mermaid
erDiagram
    rooms ||--o{ bookings : "has"

    rooms {
        INTEGER id PK
        TEXT name UK
        INTEGER capacity
    }

    bookings {
        INTEGER id PK
        INTEGER room_id FK
        TEXT title
        TEXT organiser_name
        INTEGER attendees
        TEXT date "YYYY-MM-DD"
        INTEGER start_minute "minutes since midnight"
        INTEGER end_minute "minutes since midnight"
        TEXT cancelled_at "nullable, UTC timestamp"
    }
```

A room has zero or more bookings, and each booking belongs to exactly one room. Every column is required except `cancelled_at`.

## `rooms`

| Column     | Meaning                               |
| ---------- | ------------------------------------- |
| `id`       | Primary key.                          |
| `name`     | Unique name shown to users.           |
| `capacity` | The most people the room holds (BR4). |

Three rooms are added when the app first starts: Room A (4 people), Room B (8) and Room C (12). The app has no way to add or change rooms.

## `bookings`

| Column           | Meaning                                                    |
| ---------------- | ---------------------------------------------------------- |
| `id`             | Primary key, assigned by SQLite.                           |
| `room_id`        | The booked room. References `rooms.id`.                    |
| `title`          | What the booking is for.                                   |
| `organiser_name` | Free text, because there are no user accounts.             |
| `attendees`      | Number of people expected.                                 |
| `date`           | The day of the booking, in office local time.              |
| `start_minute`   | Start time. For example, 10:00 is stored as 600.           |
| `end_minute`     | End time, stored the same way.                             |
| `cancelled_at`   | When the booking was cancelled. `NULL` while it is active. |

## Why it is shaped this way

- **One date per booking.** With a single `date` and two times, a booking cannot span two days, which is part of BR3.
- **Times as minutes since midnight.** Durations and overlaps become integer arithmetic. The API uses `HH:MM` and converts at the edge, in [`bookingInput.ts`](../src/infrastructure/bookingInput.ts).
- **Cancelling keeps the row.** It sets `cancelled_at` instead of deleting, so there is a record. Cancelled bookings are left out of the daily list and the overlap check, so the slot is free again.
- **One index on active bookings.** `bookings_by_date_and_room` covers `date`, `room_id` and `start_minute`, so the daily list and the overlap check (BR5) do not read the whole table. `date` comes first because the daily list filters only by date. Cancelled bookings are left out because neither query needs them.

## Where the rules are enforced

The tables enforce required values, unique room names and the link from a booking to its room. They do not enforce the booking rules:

| Rules      | Enforced in                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| BR1 to BR4 | `checkBookingRules` in [`src/domain/booking.ts`](../src/domain/booking.ts)                                                                                         |
| BR5        | The `INSERT` in [`src/infrastructure/sqliteBookingStore.ts`](../src/infrastructure/sqliteBookingStore.ts), which saves a booking only if no active one overlaps it |

A row written directly to the database bypasses all five rules.

## In the code

The `Room` and `Booking` types in `src/domain/booking.ts` match the tables, with camelCase names (`room_id` becomes `roomId`). `Booking` has no `cancelledAt` field, because the app only ever reads active bookings.
