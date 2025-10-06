# Customer Concern Management - Train Ticket System

This is a self-contained Express + SQLite implementation of the Customer Concern Management module for a Train Ticket Management System. It covers:

- Passenger/CSE authentication
- Concerns (create, list, message thread, status management)
- Refunds (request, approve/reject, process)
- Bookings lookup (PNR)
- Train status (get, update)
- Reviews (create/list)
- Minimal EJS dashboards for Passenger and Customer Service Executive (CSE)

## Quick Start

1. Copy `.env.example` to `.env` and set `JWT_SECRET`.

2. Install dependencies:

```bash
npm install
```

3. Reset and seed database (optional):

```bash
npm run db:reset
```

4. Start the server:

```bash
npm run dev
```

Open `http://localhost:3000`.

Demo users:
- Passenger: `passenger@example.com` / `password123`
- CSE: `cse@example.com` / `password123`

## API Overview

Auth
- POST `/api/auth/register`
- POST `/api/auth/login`
- GET `/api/auth/me`

Bookings
- GET `/api/bookings/by-pnr/:pnr`
- GET `/api/bookings/mine`

Trains
- GET `/api/trains/by-number/:number`
- POST `/api/trains/:id/status` (CSE)

Concerns
- POST `/api/concerns`
- GET `/api/concerns`
- GET `/api/concerns/:id`
- POST `/api/concerns/:id/messages`
- PATCH `/api/concerns/:id/status` (CSE)

Refunds
- POST `/api/refunds`
- GET `/api/refunds`
- PATCH `/api/refunds/:id/decision` (CSE)
- POST `/api/refunds/:id/process` (CSE)

Reviews
- POST `/api/reviews`
- GET `/api/reviews`

## Notes
- DB file is stored at `data/app.db`.
- This module is built to be integrated or run standalone for demo.
