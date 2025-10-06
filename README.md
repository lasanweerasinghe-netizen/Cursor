# Train Ticket - Customer Concern Management (Backend)

This folder contains a minimal backend for the Customer Concern Management module of a Train Ticket Management System.

## Features
- User auth (Passenger, Customer Service Executive)
- Record and view concerns per passenger
- Process refunds linked to concerns
- Record and view customer reviews
- Access booking information for verification
- Provide train status (mock) for inquiries

## Tech
- Node.js + TypeScript + Express
- Prisma ORM with SQLite (dev)

## Setup
1. cd server
2. cp .env.example .env and set `JWT_SECRET`
3. npm install
4. npx prisma migrate dev
5. npm run seed
6. npm run dev

## API (selected)
- POST /auth/register
- POST /auth/login
- POST /concerns (Passenger)
- GET /concerns (Passenger sees own, CSE sees all)
- GET /concerns/:id
- PATCH /concerns/:id/status (CSE)
- POST /concerns/:id/refund (CSE)
- PATCH /refunds/:id/status (CSE)
- POST /reviews (Passenger)
- GET /reviews (CSE)
- POST /bookings (Passenger)
- GET /bookings/:ref
- GET /trains/:trainNo/status

## Demo Accounts (after seed)
- Passenger: alice@example.com / pass1234
- CSE: bob.cse@example.com / pass1234
