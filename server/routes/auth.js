const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const db = require('../db');
const { sendVerificationEmail } = require('../services/email');

const router = express.Router();

// Load valid NetIDs
const netidsPath = path.join(__dirname, '..', 'data', 'netids.json');
const validNetIds = JSON.parse(fs.readFileSync(netidsPath, 'utf-8'));

const EATING_CLUBS = [
  'Cannon', 'Cap and Gown', 'Charter',
  'Colonial', 'Cottage', 'Ivy', 'Quadrangle',
  'Terrace', 'Tiger Inn', 'Tower'
];

// Load club membership lists — maps club name → array of member NetIDs
const CLUB_FILE_MAP = {
  'Cannon': 'cannon.json',
  'Cap and Gown': 'cap_and_gown.json',
  'Charter': 'charter.json',
  'Colonial': 'colonial.json',
  'Cottage': 'cottage.json',
  'Ivy': 'ivy.json',
  'Quadrangle': 'quadrangle.json',
  'Terrace': 'terrace.json',
  'Tiger Inn': 'tiger_inn.json',
  'Tower': 'tower.json',
};

const clubMembers = {};
for (const [club, file] of Object.entries(CLUB_FILE_MAP)) {
  const filePath = path.join(__dirname, '..', 'data', 'clubs', file);
  clubMembers[club] = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function generateCode() {
  return String(Math.floor(100000 + Math.random() * 900000)); // 6 digits
}

function issueTokens(res, user) {
  const accessToken = jwt.sign(
    { id: user.id, net_id: user.net_id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '365d' }
  );

  const refreshToken = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

  // Store refresh token in DB
  db.prepare(
    'INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (?, ?, ?)'
  ).run(user.id, refreshToken, expiresAt);

  // Set httpOnly cookies
  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 365 * 24 * 60 * 60 * 1000, // 365 days
  });

  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth', // only sent to auth endpoints
    maxAge: 365 * 24 * 60 * 60 * 1000, // 365 days
  });

  return { accessToken, refreshToken };
}

// ── POST /api/auth/register ────────────────────────────────────────────────────

router.post('/register', async (req, res) => {
  try {
    const { net_id, name, password, eating_club } = req.body;

    // Validate required fields
    if (!net_id || !name || !password) {
      return res.status(400).json({ error: 'net_id, name, and password are required' });
    }

    // Validate NetID against whitelist
    if (!validNetIds.includes(net_id.toLowerCase())) {
      return res.status(403).json({ error: 'Invalid NetID' });
    }

    // Derive email from NetID
    const email = `${net_id.toLowerCase()}@princeton.edu`;

    // Validate eating club if provided
    if (eating_club && !EATING_CLUBS.includes(eating_club)) {
      return res.status(400).json({ error: `Invalid eating club. Must be one of: ${EATING_CLUBS.join(', ')}` });
    }

    // Validate club membership — NetID must be in the club's member list
    if (eating_club && clubMembers[eating_club]) {
      if (!clubMembers[eating_club].includes(net_id.toLowerCase())) {
        return res.status(403).json({ error: `Your NetID is not a member of ${eating_club}` });
      }
    }

    // Check for existing user
    const existing = db.prepare('SELECT id FROM users WHERE net_id = ?').get(net_id.toLowerCase());
    if (existing) {
      return res.status(409).json({ error: 'An account with this NetID already exists' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Generate verification code (15 min expiry)
    const code = generateCode();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    // Insert user
    const result = db.prepare(`
      INSERT INTO users (net_id, email, name, eating_club, password_hash, verification_code, verification_expires)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(net_id.toLowerCase(), email, name, eating_club || null, passwordHash, code, expiresAt);

    // Send verification email
    await sendVerificationEmail(email, code);

    res.status(201).json({
      message: `Account created. Check ${email} for a verification code.`,
      user_id: result.lastInsertRowid,
      email,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── POST /api/auth/verify ──────────────────────────────────────────────────────

router.post('/verify', (req, res) => {
  try {
    const { net_id, code } = req.body;

    if (!net_id || !code) {
      return res.status(400).json({ error: 'net_id and code are required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE net_id = ?').get(net_id.toLowerCase());

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (user.verified) {
      return res.status(400).json({ error: 'Account is already verified' });
    }

    if (user.verification_code !== code) {
      return res.status(400).json({ error: 'Invalid verification code' });
    }

    if (new Date(user.verification_expires) < new Date()) {
      return res.status(400).json({ error: 'Verification code has expired. Please register again.' });
    }

    // Mark verified
    db.prepare('UPDATE users SET verified = 1, verification_code = NULL, verification_expires = NULL WHERE id = ?').run(user.id);

    // Issue tokens
    issueTokens(res, user);

    res.json({ message: 'Account verified successfully' });
  } catch (err) {
    console.error('Verify error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── POST /api/auth/login ───────────────────────────────────────────────────────

router.post('/login', async (req, res) => {
  try {
    const { net_id, password } = req.body;

    if (!net_id || !password) {
      return res.status(400).json({ error: 'net_id and password are required' });
    }

    const user = db.prepare('SELECT * FROM users WHERE net_id = ?').get(net_id.toLowerCase());

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (!user.verified) {
      return res.status(403).json({ error: 'Account not verified. Check your email for the verification code.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Issue tokens
    issueTokens(res, user);

    res.json({
      message: 'Logged in successfully',
      user: { id: user.id, net_id: user.net_id, email: user.email, name: user.name, eating_club: user.eating_club },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── POST /api/auth/refresh ─────────────────────────────────────────────────────

router.post('/refresh', (req, res) => {
  try {
    const token = req.cookies?.refresh_token;

    if (!token) {
      return res.status(401).json({ error: 'No refresh token' });
    }

    const stored = db.prepare('SELECT * FROM refresh_tokens WHERE token = ?').get(token);

    if (!stored || new Date(stored.expires_at) < new Date()) {
      // Clean up expired token
      if (stored) db.prepare('DELETE FROM refresh_tokens WHERE id = ?').run(stored.id);
      res.clearCookie('access_token');
      res.clearCookie('refresh_token', { path: '/api/auth' });
      return res.status(401).json({ error: 'Refresh token expired or invalid' });
    }

    // Rotate: delete old, issue new
    db.prepare('DELETE FROM refresh_tokens WHERE id = ?').run(stored.id);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(stored.user_id);
    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    issueTokens(res, user);

    res.json({ message: 'Tokens refreshed' });
  } catch (err) {
    console.error('Refresh error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── POST /api/auth/logout ──────────────────────────────────────────────────────

router.post('/logout', (req, res) => {
  const token = req.cookies?.refresh_token;

  if (token) {
    db.prepare('DELETE FROM refresh_tokens WHERE token = ?').run(token);
  }

  res.clearCookie('access_token');
  res.clearCookie('refresh_token', { path: '/api/auth' });
  res.json({ message: 'Logged out' });
});

module.exports = router;
