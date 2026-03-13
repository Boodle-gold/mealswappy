const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// ── GET /api/users/me ──────────────────────────────────────────────────────────

router.get('/me', (req, res) => {
  const user = db.prepare(
    'SELECT id, net_id, email, name, eating_club, created_at FROM users WHERE id = ?'
  ).get(req.user.id);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  res.json(user);
});

// ── GET /api/users/search ──────────────────────────────────────────────────────

router.get('/search', (req, res) => {
  const { q } = req.query;

  if (!q || q.length < 2) {
    return res.status(400).json({ error: 'Search query must be at least 2 characters' });
  }

  const users = db.prepare(`
    SELECT id, net_id, name, eating_club
    FROM users
    WHERE verified = 1
      AND id != ?
      AND (name LIKE ? OR net_id LIKE ?)
    LIMIT 20
  `).all(req.user.id, `%${q}%`, `%${q}%`);

  res.json(users);
});

module.exports = router;
