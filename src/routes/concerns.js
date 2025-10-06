const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Create a concern (Passenger)
router.post('/', requireAuth, (req, res) => {
  const { bookingId, subject, description, priority } = req.body;
  if (!subject || !description) return res.status(400).json({ error: 'Missing fields' });
  let assignedCseId = null;
  const cse = db.prepare("SELECT id FROM users WHERE role = 'CSE' ORDER BY id LIMIT 1").get();
  if (cse) assignedCseId = cse.id;
  const info = db.prepare(`
    INSERT INTO concerns (user_id, booking_id, subject, description, priority, assigned_cse_id)
    VALUES (?,?,?,?,?,?)
  `).run(req.user.id, bookingId || null, subject, description, priority || 'LOW', assignedCseId);
  res.status(201).json({ id: info.lastInsertRowid });
});

// List concerns (Passenger sees own, CSE sees all)
router.get('/', requireAuth, (req, res) => {
  let rows;
  if (req.user.role === 'CSE') {
    rows = db.prepare(`
      SELECT c.*, u.name as passenger_name
      FROM concerns c
      JOIN users u ON u.id = c.user_id
      ORDER BY c.created_at DESC
      LIMIT 200
    `).all();
  } else {
    rows = db.prepare('SELECT * FROM concerns WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
  }
  res.json({ concerns: rows });
});

// Get concern with messages
router.get('/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const concern = db.prepare('SELECT * FROM concerns WHERE id = ?').get(id);
  if (!concern) return res.status(404).json({ error: 'Not found' });
  if (req.user.role !== 'CSE' && concern.user_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  const messages = db.prepare('SELECT cm.*, u.name as sender_name FROM concern_messages cm JOIN users u ON u.id = cm.sender_id WHERE concern_id = ? ORDER BY created_at ASC').all(id);
  res.json({ concern, messages });
});

// Add message to a concern (both roles)
router.post('/:id/messages', requireAuth, (req, res) => {
  const { id } = req.params;
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });
  const concern = db.prepare('SELECT * FROM concerns WHERE id = ?').get(id);
  if (!concern) return res.status(404).json({ error: 'Not found' });
  if (req.user.role !== 'CSE' && concern.user_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  const info = db.prepare('INSERT INTO concern_messages (concern_id, sender_id, message) VALUES (?,?,?)').run(id, req.user.id, message);
  db.prepare("UPDATE concerns SET updated_at = datetime('now') WHERE id = ?").run(id);
  res.status(201).json({ id: info.lastInsertRowid });
});

// Update concern status (CSE only)
router.patch('/:id/status', requireAuth, (req, res) => {
  if (req.user.role !== 'CSE') return res.status(403).json({ error: 'Forbidden' });
  const { id } = req.params;
  const { status } = req.body;
  const allowed = ['OPEN','IN_PROGRESS','RESOLVED','REJECTED'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const row = db.prepare('SELECT id FROM concerns WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Not found' });
  db.prepare("UPDATE concerns SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
  res.json({ ok: true });
});

module.exports = router;
