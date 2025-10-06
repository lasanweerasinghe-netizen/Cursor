const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Create refund request linked to concern (Passenger or CSE)
router.post('/', requireAuth, (req, res) => {
  const { concernId, bookingId, amount } = req.body;
  if (!concernId || !bookingId || !amount) return res.status(400).json({ error: 'Missing fields' });
  const concern = db.prepare('SELECT * FROM concerns WHERE id = ?').get(concernId);
  if (!concern) return res.status(404).json({ error: 'Concern not found' });
  if (req.user.role !== 'CSE' && concern.user_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  const info = db.prepare('INSERT INTO refunds (concern_id, booking_id, amount) VALUES (?,?,?)').run(concernId, bookingId, amount);
  res.status(201).json({ id: info.lastInsertRowid });
});

// List refunds (CSE sees all, passenger sees own via concern linkage)
router.get('/', requireAuth, (req, res) => {
  let rows;
  if (req.user.role === 'CSE') {
    rows = db.prepare(`
      SELECT r.*, c.user_id as passenger_id FROM refunds r
      JOIN concerns c ON c.id = r.concern_id
      ORDER BY r.created_at DESC
    `).all();
  } else {
    rows = db.prepare(`
      SELECT r.* FROM refunds r
      JOIN concerns c ON c.id = r.concern_id
      WHERE c.user_id = ?
      ORDER BY r.created_at DESC
    `).all(req.user.id);
  }
  res.json({ refunds: rows });
});

// Approve or reject (CSE)
router.patch('/:id/decision', requireAuth, (req, res) => {
  if (req.user.role !== 'CSE') return res.status(403).json({ error: 'Forbidden' });
  const { id } = req.params;
  const { decision } = req.body; // 'APPROVED' or 'REJECTED'
  if (!['APPROVED','REJECTED'].includes(decision)) return res.status(400).json({ error: 'Invalid decision' });
  const row = db.prepare('SELECT * FROM refunds WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  db.prepare('UPDATE refunds SET status = ? WHERE id = ?').run(decision, id);
  res.json({ ok: true });
});

// Process approved refund (CSE)
router.post('/:id/process', requireAuth, (req, res) => {
  if (req.user.role !== 'CSE') return res.status(403).json({ error: 'Forbidden' });
  const { id } = req.params;
  const refund = db.prepare('SELECT * FROM refunds WHERE id = ?').get(id);
  if (!refund) return res.status(404).json({ error: 'Not found' });
  if (refund.status !== 'APPROVED') return res.status(400).json({ error: 'Refund must be APPROVED before processing' });
  const reference = 'REF' + Math.random().toString(36).slice(2,10).toUpperCase();
  db.prepare("UPDATE refunds SET status = 'PROCESSED', processed_at = datetime('now'), reference = ? WHERE id = ?").run(reference, id);
  res.json({ ok: true, reference });
});

module.exports = router;
