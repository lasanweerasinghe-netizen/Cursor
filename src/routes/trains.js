const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Get train by number
router.get('/by-number/:number', requireAuth, (req, res) => {
  const { number } = req.params;
  const train = db.prepare('SELECT * FROM trains WHERE number = ?').get(number);
  if (!train) return res.status(404).json({ error: 'Train not found' });
  const status = db.prepare('SELECT * FROM train_status_updates WHERE train_id = ? ORDER BY updated_at DESC LIMIT 1').get(train.id);
  res.json({ train, status });
});

// Update train status (CSE)
router.post('/:id/status', requireAuth, (req, res) => {
  if (req.user.role !== 'CSE') return res.status(403).json({ error: 'Forbidden' });
  const { id } = req.params;
  const { status, delayMinutes, message } = req.body;
  const train = db.prepare('SELECT id FROM trains WHERE id = ?').get(id);
  if (!train) return res.status(404).json({ error: 'Train not found' });
  const info = db.prepare('INSERT INTO train_status_updates (train_id, status, delay_minutes, message) VALUES (?,?,?,?)')
    .run(id, status || 'ON_TIME', delayMinutes ?? null, message || null);
  res.status(201).json({ id: info.lastInsertRowid });
});

module.exports = router;
