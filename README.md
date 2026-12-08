# Badminton Session Manager

A web app for badminton clubs and friend groups to run weekly sessions: sign up, waitlist, split costs and (soon) generate fair doubles rotations.

> Status: back end in progress. Front end and rotation algorithm to come.

## Features

- [x] Register and log in (bcrypt password hashing, JWT tokens)
- [x] Create and list sessions (venue, time, courts, max players, court and shuttle costs)
- [x] Sign up with automatic waitlist, and waitlist promotion when someone withdraws
- [x] Cost split per confirmed player, rounded up to the cent
- [ ] Fair doubles rotation (`server/src/rotation.js`)
- [ ] React front end
- [ ] Attendance history
- [ ] Deployment

## Tech

Node.js, Express, PostgreSQL. React (Vite) front end to come.

## Run the server locally

You need Node 20+ and a PostgreSQL database.

```
cd server
npm install
cp .env.example .env     # then edit DATABASE_URL and JWT_SECRET
npm run db:init          # creates the tables
npm run dev
```

Check it works: open http://localhost:4000/health, which should show `{"ok":true}`.

## Tests

```
cd server
npm test
```

The tests use an in-memory PostgreSQL emulator (pg-mem), so no database is needed.

## API

All routes except `/auth/*` and `/health` need the header `Authorization: Bearer <token>`.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/auth/register` | Create an account (`name`, `email`, `password`) |
| POST | `/auth/login` | Returns a token |
| GET | `/sessions` | List sessions with confirmed and waitlist counts |
| POST | `/sessions` | Create a session |
| GET | `/sessions/:id` | One session with confirmed and waitlisted players |
| POST | `/sessions/:id/signup` | Sign up (confirmed or waitlist) |
| DELETE | `/sessions/:id/signup` | Withdraw; promotes the first waitlisted player |
| GET | `/sessions/:id/cost` | Cost per confirmed player |
| POST | `/sessions/:id/rotation` | Generate pairings (not implemented yet) |

## Rotation design (to implement)

Each court holds four players. Each round, choose who plays and how they pair up so that:

1. players who have played the fewest games play first,
2. partners are not repeated,
3. opponents are not repeated.

Track games played, times partnered and times opposed per player, and pick the pairing with the lowest repeat score.
