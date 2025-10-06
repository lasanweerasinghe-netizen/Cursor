const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Create a review (Passenger)
router.post('/', requireAuth, (req, res) => {
  const { trainId, rating, comment } = req.body;
  if (!rating) return res.status(400).json({ error: 'Rating required' });
  const info = db.prepare('INSERT INTO reviews (user_id, train_id, rating, comment) VALUES (?,?,?,?)')
    .run(req.user.id, trainId || null, rating, comment || null);
  res.status(201).json({ id: info.lastInsertRowid });
});

// List reviews for a train or latest
router.get('/', (req, res) => {
  const { trainId } = req.query;
  let rows;
  if (trainId) {
    rows = db.prepare('SELECT r.*, u.name as author FROM reviews r JOIN users u ON u.id = r.user_id WHERE train_id = ? ORDER BY r.created_at DESC').all(trainId);
  } else {
    rows = db.prepare('SELECT r.*, u.name as author FROM reviews r JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC LIMIT 50').all();
  }
  res.json({ reviews: rows });
});

module.exports = router;
