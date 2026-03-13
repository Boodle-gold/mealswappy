const jwt = require('jsonwebtoken');
const db = require('../db');

/**
 * Middleware for scanner-only routes.
 * Reads a scanner JWT from the `scanner_token` cookie.
 */
function requireScanner(req, res, next) {
  const token = req.cookies?.scanner_token;

  if (!token) {
    return res.status(401).json({ error: 'Scanner authentication required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.role !== 'scanner') {
      return res.status(403).json({ error: 'Not a scanner account' });
    }

    const scanner = db.prepare('SELECT * FROM scanners WHERE id = ?').get(payload.id);
    if (!scanner) {
      return res.status(401).json({ error: 'Scanner not found' });
    }

    req.scanner = scanner;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired scanner token' });
  }
}

module.exports = { requireScanner };
