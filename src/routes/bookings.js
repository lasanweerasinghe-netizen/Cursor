const express = require('express');
const db = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Lookup booking by PNR (passenger or CSE)
router.get('/by-pnr/:pnr', requireAuth, (req, res) => {
  const { pnr } = req.params;
  const booking = db.prepare(`
    SELECT b.*, u.name as passenger_name, t.number as train_number, t.name as train_name
    FROM bookings b
    JOIN users u ON u.id = b.user_id
    JOIN trains t ON t.id = b.train_id
    WHERE b.pnr = ?
  `).get(pnr);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (req.user.role !== 'CSE' && booking.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  res.json({ booking });
});

// Passenger list own bookings
router.get('/mine', requireAuth, requireRole('PASSENGER', 'CSE'), (req, res) => {
  let rows;
  if (req.user.role === 'CSE') {
    rows = db.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 100').all();
  } else {
    rows = db.prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  }
  res.json({ bookings: rows });
});

module.exports = router;
