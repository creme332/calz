# calz

A small web app for booking meeting rooms without double-booking. You can book a room, see each room's bookings for a date, and cancel a booking.

It uses TypeScript, Express and SQLite on the server, and plain HTML, CSS and JavaScript in the browser.

## Running the app

You need Node.js 22, version 22.13 or later.

```sh
npm install
npm start
```

Then open http://localhost:3000. To use another port, run `PORT=4000 npm start`.

The first start creates the database, `calz.db`, with three rooms: Room A (4 people), Room B (8) and Room C (12). To start again with no bookings, stop the app and delete that file.

Node prints warnings that SQLite and type stripping are experimental. They are expected.

To run the checks:

```sh
npm test
npm run typecheck
```

To try the API by hand, use the requests in [`api.rest`](api.rest) with the VS Code REST Client extension.

## Design notes

### 1. How is the code organised, and where do the booking rules live?

- `src/domain/` holds the types and the booking rules. It imports nothing from the rest of the app.
- `src/application/` holds the use cases: book, cancel and list.
- `src/infrastructure/` holds the SQLite and HTTP code.
- `public/` holds the page, and `tests/` mirrors the folders in `src/`.

Four of the five rules (valid times, duration, opening hours and capacity) are in one function, `checkBookingRules` in `src/domain/booking.ts`. It needs only the request and the room, so it can be read and tested without a database or a server.

The overlap rule is the exception. It depends on the other bookings, so it is part of the SQL that saves a booking, in `src/infrastructure/sqliteBookingStore.ts`. The next answer explains why.

### 2. What if two people book the same slot at the same moment?

One booking is saved, and the other person sees a message that the room is already booked.

The risk is checking for an overlap and then saving as two separate steps, because both requests could pass the check before either one saves. Here a single SQL statement does both, and SQLite allows only one write at a time, so the second insert always sees the first booking. With PostgreSQL, which allows concurrent writes, I would add an exclusion constraint so that the database itself refuses overlaps.

### 3. How would you add weekly recurring bookings?

**Data:** add a `booking_series` table with one row per series (room, title, organiser, attendees, times, first date and an optional last date), and a `series_exceptions` table for cancelled dates. Individual weeks are not saved.

**Logic:** the daily list combines normal bookings with the series that fall on that date, leaving out exceptions. The overlap check must compare both, so it would no longer fit in the single `INSERT` above. I would run the check and the save in one `BEGIN IMMEDIATE` transaction, which stops other writes in between.

I chose this over saving a row for every week because a series can have no end date and is simple to change. The cost is a more complex overlap check.

## Assumptions

- Bookings in the past are allowed, because the brief does not rule them out.
- All times are the office's local time, so there is no time zone handling.
- The limits are inclusive: exactly 15 minutes, exactly 4 hours, an 08:00 start and a 19:00 end are all allowed.
- A booking needs at least one attendee, plus a title and an organiser name of up to 100 characters that each contain a letter or number.
- Cancelled bookings are hidden but kept in the database, so there is a record of them.
- The brief does not name the rooms or give their capacities, so I chose them.

## Known issues

- There are no user accounts, so anyone who can reach the server can cancel any booking. The brief did not ask for logins.
- The list does not update by itself when someone else books or cancels. The server still refuses a clash.
- Node's built-in SQLite and type stripping are experimental, so I limited the app to Node 22. I accepted this to avoid a build step and a native dependency.
- The automated tests cover the server but not the browser code.

## What I would do next

1. Add automated browser tests for booking, cancelling and error messages.
2. Let users edit a booking, instead of cancelling and booking again.
3. Add user accounts, so that only the organiser can cancel a booking.
4. Add weekly recurring bookings, as described above.

## AI usage

I used Claude Code to propose a data model, research how calendar systems
handle double-booking and recurrence, draft docs/requirements.md and CLAUDE.md,
and write code.

I chose the stack before using AI: TypeScript for type safety, plain JavaScript to keep the frontend small, and SQLite to avoid running a database in Docker.

Where it changed my mind:

- I planned to use `SELECT ... FOR UPDATE` to deal with double booking, but SQLite doesn't support it. I used a single `INSERT ... SELECT ... WHERE NOT EXISTS` statement instead because it checks for an overlap and saves in one step, so no other request can take the slot in between.

Where I changed its direction:

- It proposed Node's built-in HTTP server. I chose Express to keep the routing tidier.
- It put the tests next to the source files. I moved them to a separate `tests/` folder.

**How I checked its output:** I read each diff, tested the rule boundaries, and tested the API by hand using `api.rest`.

## References

- [Google Calendar API: events and calendars](https://developers.google.com/workspace/calendar/api/concepts/events-calendars): recurring events
- [System design video](https://www.youtube.com/watch?v=SXBNxratJQs): storing a series instead of every week