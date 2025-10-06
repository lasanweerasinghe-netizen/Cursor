import { PrismaClient, UserRole } from '../src/generated/prisma/index.js';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('pass1234', 10);
  const [passenger, cse] = await Promise.all([
    prisma.user.upsert({
      where: { email: 'alice@example.com' },
      update: {},
      create: { email: 'alice@example.com', fullName: 'Alice Passenger', passwordHash, role: 'PASSENGER' as UserRole },
    }),
    prisma.user.upsert({
      where: { email: 'bob.cse@example.com' },
      update: {},
      create: { email: 'bob.cse@example.com', fullName: 'Bob CSE', passwordHash, role: 'CSE' as UserRole },
    }),
  ]);

  const booking = await prisma.booking.upsert({
    where: { bookingRef: 'PNR1234567' },
    update: {},
    create: {
      bookingRef: 'PNR1234567',
      passengerId: passenger.id,
      trainNo: 'TR1001',
      departureTime: new Date(Date.now() + 3600_000),
      status: 'CONFIRMED',
    },
  });

  const concern = await prisma.concern.create({
    data: {
      passengerId: passenger.id,
      bookingRef: booking.bookingRef,
      subject: 'Wrong seat assigned',
      description: 'I was assigned a different seat than booked.',
      activities: { create: { actorId: passenger.id, action: 'CREATED' } },
    },
  });

  console.log({ passenger, cse, booking, concern });
}

main().finally(async () => {
  await prisma.$disconnect();
});
