# calz: Meeting Room Booker

A small web app for booking meeting rooms without double-booking.
`docs/requirements.md` is the source of truth. Refer to booking rules by ID (BR1 to BR5).

## How to work with me

- I own the architecture, data model and design decisions. Propose an approach and wait for my OK before writing code.
- Work in small steps that I can review and explain myself.
- Ask before adding a dependency, an abstraction, or anything not in the requirements.
- Prefer simple, readable code over clever code.
- Challenge my decisions when you disagree, and say why.

## Stack

- Backend: TypeScript (strict mode) on Node.js
- Frontend: plain HTML, CSS and JavaScript, no framework
- Database: SQLite

## Architecture

- `src/domain/`: rooms, bookings and booking rules. Must not import from the other layers, the database or HTTP.
- `src/application/`: use cases such as book, cancel and list. Coordinates the domain and storage.
- `src/infrastructure/`: SQLite and HTTP code. No booking rules here, except the overlap query that BR5 needs.

The server enforces every rule. Any check in the frontend is only a convenience.

## Database

- snake_case table and column names.
- Always use parameterised queries.
- Two bookings overlap when `newStart < existingEnd && newEnd > existingStart`. Back-to-back is allowed.

## Tests

- Every booking rule has tests, including its boundary values (for example exactly 15 minutes and exactly 4 hours).
- Cover all 7 overlap cases in `docs/requirements.md`.
- Run the tests before each commit. Never weaken a test to make it pass.

## Commits

- Commit only when I ask.
- One purpose per commit, with its tests included.
- Imperative subject under about 70 characters, for example `reject overlapping bookings (BR5)`. Use the body for why, when it isn't obvious.

## Commands

Requires Node 22.13 or later within version 22.

- Install: `npm install`
- Run: `npm start`
- Test: `npm test`
- Type-check: `npm run typecheck` (Node strips types without checking them)
