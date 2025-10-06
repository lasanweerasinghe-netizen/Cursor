import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { PrismaClient, UserRole } from './generated/prisma/index.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
dotenv.config();
const prisma = new PrismaClient();
const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
// Simple auth middleware
function auth(required = true) {
    return async (req, res, next) => {
        const header = req.headers.authorization;
        if (!header) {
            if (required)
                return res.status(401).json({ error: 'Missing token' });
            return next();
        }
        try {
            const token = header.replace('Bearer ', '');
            const payload = jwt.verify(token, JWT_SECRET);
            const user = await prisma.user.findUnique({ where: { id: payload.sub } });
            if (!user)
                return res.status(401).json({ error: 'Invalid user' });
            req.user = user;
            next();
        }
        catch (e) {
            if (required)
                return res.status(401).json({ error: 'Invalid token' });
            next();
        }
    };
}
function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user)
            return res.status(401).json({ error: 'Unauthorized' });
        if (!roles.includes(req.user.role))
            return res.status(403).json({ error: 'Forbidden' });
        next();
    };
}
// Auth routes
app.post('/auth/register', async (req, res) => {
    const { email, password, fullName, role } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing)
        return res.status(400).json({ error: 'Email in use' });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { email, passwordHash, fullName, role } });
    res.json(user);
});
app.post('/auth/login', async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user)
        return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok)
        return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user });
});
// Concerns
app.post('/concerns', auth(true), requireRole(UserRole.PASSENGER), async (req, res) => {
    const { bookingRef, subject, description } = req.body;
    const concern = await prisma.concern.create({
        data: {
            passengerId: req.user.id,
            bookingRef,
            subject,
            description,
            activities: { create: { actorId: req.user.id, action: 'CREATED' } },
        },
        include: { activities: true },
    });
    res.json(concern);
});
app.get('/concerns', auth(true), async (req, res) => {
    const where = req.user.role === 'PASSENGER' ? { passengerId: req.user.id } : {};
    const concerns = await prisma.concern.findMany({ where, orderBy: { createdAt: 'desc' } });
    res.json(concerns);
});
app.get('/concerns/:id', auth(true), async (req, res) => {
    const concern = await prisma.concern.findUnique({
        where: { id: req.params.id },
        include: { refund: true, activities: true },
    });
    if (!concern)
        return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'PASSENGER' && concern.passengerId !== req.user.id)
        return res.status(403).json({ error: 'Forbidden' });
    res.json(concern);
});
app.patch('/concerns/:id/status', auth(true), requireRole(UserRole.CSE, UserRole.ADMIN), async (req, res) => {
    const { status, note } = req.body;
    const isResolved = status === 'RESOLVED';
    const concern = await prisma.concern.update({
        where: { id: req.params.id },
        data: {
            status: status,
            resolvedBy: isResolved ? { connect: { id: req.user.id } } : { disconnect: true },
            resolvedAt: isResolved ? new Date() : null,
            activities: { create: { actorId: req.user.id, action: 'STATUS_CHANGED', note: note ?? null } },
        },
        include: { activities: true },
    });
    res.json(concern);
});
// Refunds
app.post('/concerns/:id/refund', auth(true), requireRole(UserRole.CSE, UserRole.ADMIN), async (req, res) => {
    const { amountCents, currency, reason, bookingRef } = req.body;
    const refund = await prisma.refund.create({
        data: {
            concernId: req.params.id,
            amountCents,
            currency,
            reason,
            bookingRef,
            processedById: req.user.id,
        },
    });
    await prisma.concernActivity.create({ data: { concernId: req.params.id, actorId: req.user.id, action: 'REFUND_CREATED' } });
    res.json(refund);
});
app.patch('/refunds/:id/status', auth(true), requireRole(UserRole.CSE, UserRole.ADMIN), async (req, res) => {
    const { status } = req.body;
    const refund = await prisma.refund.update({
        where: { id: req.params.id },
        data: {
            status: status,
            processedAt: status === 'PAID' ? new Date() : null,
            processedBy: { connect: { id: req.user.id } },
        },
    });
    const concern = await prisma.concern.findUnique({ where: { id: refund.concernId } });
    if (concern) {
        await prisma.concernActivity.create({ data: { concernId: concern.id, actorId: req.user.id, action: 'REFUND_STATUS_CHANGED' } });
    }
    res.json(refund);
});
// Reviews
app.post('/reviews', auth(true), requireRole(UserRole.PASSENGER), async (req, res) => {
    const { rating, comment } = req.body;
    const review = await prisma.review.create({ data: { passengerId: req.user.id, rating, comment } });
    res.json(review);
});
app.get('/reviews', auth(true), requireRole(UserRole.CSE, UserRole.ADMIN), async (_req, res) => {
    const reviews = await prisma.review.findMany({ orderBy: { createdAt: 'desc' }, include: { passenger: true } });
    res.json(reviews);
});
// Bookings (simplified for verification during concerns)
app.post('/bookings', auth(true), requireRole(UserRole.PASSENGER), async (req, res) => {
    const { bookingRef, trainNo, departureTime, seatNo, status } = req.body;
    const booking = await prisma.booking.create({
        data: {
            bookingRef,
            trainNo,
            departureTime: new Date(departureTime),
            seatNo,
            status,
            passengerId: req.user.id,
        },
    });
    res.json(booking);
});
app.get('/bookings/:ref', auth(true), async (req, res) => {
    const booking = await prisma.booking.findUnique({ where: { bookingRef: req.params.ref } });
    if (!booking)
        return res.status(404).json({ error: 'Not found' });
    if (req.user.role === 'PASSENGER' && booking.passengerId !== req.user.id)
        return res.status(403).json({ error: 'Forbidden' });
    res.json(booking);
});
// Train live status mock integration
app.get('/trains/:trainNo/status', auth(true), async (req, res) => {
    // Mocked provider; replace with real API later
    const { trainNo } = req.params;
    const now = new Date();
    res.json({ trainNo, status: 'ON_TIME', lastUpdated: now.toISOString(), etaMinutes: 0 });
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
});
//# sourceMappingURL=index.js.map