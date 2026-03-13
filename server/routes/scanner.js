const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { requireScanner } = require('../middleware/scannerAuth');

const router = express.Router();

// ── POST /api/scanner/login ────────────────────────────────────────────────────

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'username and password are required' });
    }

    const scanner = db.prepare('SELECT * FROM scanners WHERE username = ?').get(username);

    if (!scanner) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, scanner.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Issue a long-lived token for scanner devices
    const token = jwt.sign(
      { id: scanner.id, location: scanner.location, role: 'scanner' },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.cookie('scanner_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    });

    res.json({
      message: 'Scanner logged in',
      scanner: { id: scanner.id, location: scanner.location, username: scanner.username },
    });
  } catch (err) {
    console.error('Scanner login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── GET /api/scanner/me ────────────────────────────────────────────────────────

router.get('/me', requireScanner, (req, res) => {
  res.json({
    id: req.scanner.id,
    location: req.scanner.location,
    username: req.scanner.username,
  });
});

// ── POST /api/scanner/scan ─────────────────────────────────────────────────────
// Scanner scans a QR code — location is auto-determined from scanner account

router.post('/scan', requireScanner, (req, res) => {
  try {
    const { swap_id, qr_token, location } = req.body;

    if (!swap_id || !qr_token || !location) {
      return res.status(400).json({ error: 'swap_id, qr_token, and location are required' });
    }

    // Verify the scanned location matches the scanner's own location
    if (location !== req.scanner.location) {
      return res.status(400).json({
        error: `This QR code is for ${location}. You are the ${req.scanner.location} scanner.`
      });
    }

    const swap = db.prepare('SELECT * FROM swaps WHERE id = ?').get(swap_id);

    if (!swap) {
      return res.status(404).json({ error: 'Swap not found' });
    }

    if (swap.status !== 'accepted') {
      return res.status(400).json({ error: 'Swap is not in accepted status' });
    }

    if (swap.qr_token !== qr_token) {
      return res.status(403).json({ error: 'Invalid QR token' });
    }

    // Validate the location matches one of the swap locations
    if (location !== swap.creator_location && location !== swap.acceptor_location) {
      return res.status(400).json({ error: 'Location does not match swap locations' });
    }

    // Check if this location was already scanned
    const existing = db.prepare('SELECT id FROM scan_events WHERE swap_id = ? AND location = ?').get(swap_id, location);
    if (existing) {
      return res.status(400).json({ error: 'This location has already been scanned for this swap' });
    }

    // Record the scan
    db.prepare('INSERT INTO scan_events (swap_id, scanner_id, location) VALUES (?, ?, ?)').run(swap_id, req.scanner.id, location);

    // Check if both locations have been scanned
    const scanCount = db.prepare('SELECT COUNT(*) as count FROM scan_events WHERE swap_id = ?').get(swap_id).count;

    if (scanCount >= 2) {
      db.prepare("UPDATE swaps SET status = 'completed' WHERE id = ?").run(swap_id);
    }

    const updated = db.prepare('SELECT * FROM swaps WHERE id = ?').get(swap_id);

    res.json({
      message: scanCount >= 2 ? 'Swap completed!' : 'Scan recorded!',
      completed: scanCount >= 2,
      swap: updated,
    });
  } catch (err) {
    console.error('Scanner scan error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── POST /api/scanner/logout ───────────────────────────────────────────────────

router.post('/logout', (req, res) => {
  res.clearCookie('scanner_token');
  res.json({ message: 'Scanner logged out' });
});

module.exports = router;
