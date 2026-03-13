const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// All swap routes require authentication
router.use(requireAuth);

const EATING_CLUBS = [
  'Cannon', 'Cap and Gown', 'Charter',
  'Colonial', 'Cottage', 'Ivy', 'Quadrangle',
  'Terrace', 'Tiger Inn', 'Tower'
];

const LOCATIONS = [...EATING_CLUBS, 'Dining Hall'];

// ── GET /api/swaps ─────────────────────────────────────────────────────────────
// List swaps. ?status=open|accepted|completed  ?club=ClubName  ?mine=true

router.get('/', (req, res) => {
  try {
    let query = `
      SELECT s.*,
             creator.name  AS creator_name,
             creator.net_id AS creator_net_id,
             creator.eating_club AS creator_club,
             acceptor.name AS acceptor_name,
             acceptor.net_id AS acceptor_net_id,
             acceptor.eating_club AS acceptor_club,
             (SELECT GROUP_CONCAT(se.location) FROM scan_events se WHERE se.swap_id = s.id) AS scanned_locations
      FROM swaps s
      JOIN users creator ON s.creator_id = creator.id
      LEFT JOIN users acceptor ON s.acceptor_id = acceptor.id
      WHERE 1=1
    `;
    const params = [];

    if (req.query.status) {
      query += ' AND s.status = ?';
      params.push(req.query.status);
    }

    if (req.query.club) {
      query += ' AND (s.creator_location = ? OR s.acceptor_location = ?)';
      params.push(req.query.club, req.query.club);
    }

    if (req.query.mine === 'true') {
      query += ' AND (s.creator_id = ? OR s.acceptor_id = ?)';
      params.push(req.user.id, req.user.id);
    }

    query += ' ORDER BY s.created_at DESC LIMIT 100';

    const swaps = db.prepare(query).all(...params);
    res.json(swaps);
  } catch (err) {
    console.error('Get swaps error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── POST /api/swaps ────────────────────────────────────────────────────────────
// Send a swap invite to a specific student

router.post('/', (req, res) => {
  try {
    const { acceptor_id } = req.body;

    if (!acceptor_id) {
      return res.status(400).json({ error: 'acceptor_id is required (select a student to swap with)' });
    }

    if (acceptor_id === req.user.id) {
      return res.status(400).json({ error: 'You cannot send a swap invite to yourself' });
    }

    // Check target student exists
    const target = db.prepare('SELECT id, name FROM users WHERE id = ? AND verified = 1').get(acceptor_id);
    if (!target) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Derive creator's dining location from their profile
    const creator = db.prepare('SELECT eating_club FROM users WHERE id = ?').get(req.user.id);
    const creator_location = creator.eating_club || 'Dining Hall';

    const result = db.prepare(`
      INSERT INTO swaps (creator_id, acceptor_id, creator_location, status) VALUES (?, ?, ?, 'pending')
    `).run(req.user.id, acceptor_id, creator_location);

    const swap = db.prepare('SELECT * FROM swaps WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(swap);
  } catch (err) {
    console.error('Create swap error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── PUT /api/swaps/:id/accept ──────────────────────────────────────────────────
// Accept a pending swap invite

router.put('/:id/accept', (req, res) => {
  try {
    const swapId = req.params.id;

    const swap = db.prepare('SELECT * FROM swaps WHERE id = ?').get(swapId);

    if (!swap) {
      return res.status(404).json({ error: 'Swap not found' });
    }

    if (swap.status !== 'pending') {
      return res.status(400).json({ error: 'This swap is not pending acceptance' });
    }

    // Only the invited student can accept
    if (swap.acceptor_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the invited student can accept this swap' });
    }

    const qrToken = crypto.randomUUID();

    // Derive acceptor's dining location from their profile
    const acceptor = db.prepare('SELECT eating_club FROM users WHERE id = ?').get(req.user.id);
    const acceptor_location = acceptor.eating_club || 'Dining Hall';

    db.prepare(`
      UPDATE swaps SET acceptor_location = ?, status = 'accepted', qr_token = ?
      WHERE id = ?
    `).run(acceptor_location, qrToken, swapId);

    const updated = db.prepare('SELECT * FROM swaps WHERE id = ?').get(swapId);
    res.json(updated);
  } catch (err) {
    console.error('Accept swap error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── PUT /api/swaps/:id/decline ─────────────────────────────────────────────────
// Decline a pending swap invite (only the invited student can decline)

router.put('/:id/decline', (req, res) => {
  try {
    const swap = db.prepare('SELECT * FROM swaps WHERE id = ?').get(req.params.id);

    if (!swap) {
      return res.status(404).json({ error: 'Swap not found' });
    }

    if (swap.acceptor_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the invited student can decline' });
    }

    if (swap.status !== 'pending') {
      return res.status(400).json({ error: 'Swap is not pending' });
    }

    db.prepare("UPDATE swaps SET status = 'cancelled' WHERE id = ?").run(req.params.id);
    res.json({ message: 'Swap declined' });
  } catch (err) {
    console.error('Decline error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── DELETE /api/swaps/:id ──────────────────────────────────────────────────────
// Cancel a swap (only creator can cancel, only if still open)

router.delete('/:id', (req, res) => {
  try {
    const swap = db.prepare('SELECT * FROM swaps WHERE id = ?').get(req.params.id);

    if (!swap) {
      return res.status(404).json({ error: 'Swap not found' });
    }

    if (swap.creator_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the creator can cancel a swap' });
    }

    if (swap.status !== 'open' && swap.status !== 'pending') {
      return res.status(400).json({ error: 'Only open or pending swaps can be cancelled' });
    }

    db.prepare("UPDATE swaps SET status = 'cancelled' WHERE id = ?").run(req.params.id);
    res.json({ message: 'Swap cancelled' });
  } catch (err) {
    console.error('Cancel swap error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
