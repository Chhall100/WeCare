const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const AuditLog = require('../models/AuditLog');

dotenv.config();

const generateId = (prefix = '') =>
  `${prefix}${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

// bcrypt is a one-way hashing algorithm — there is no "decrypt" step.
// Storing raw passwords is catastrophically insecure: a single database
// breach exposes every user's credentials across every site they reuse
// that password on. bcrypt solves this in three ways:
//
//   1. SALT — genSalt(10) generates a unique random value per password so
//      two users with the same password produce completely different hashes.
//      This defeats rainbow-table lookups entirely.
//
//   2. COST FACTOR (saltRounds = 10) — bcrypt deliberately runs ~1,024
//      hashing iterations. This makes brute-force attacks ~1,000× slower
//      than a plain SHA-256 hash without meaningfully slowing login UX.
//      Raise the cost factor if hardware improves or threat level demands it.
//
//   3. ONE-WAY — the hash cannot be reversed. Verification is always done
//      by hashing the candidate again and comparing outputs (see comparePassword).
const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(10); // cost factor 10 ≈ ~100ms on modern hardware
  return bcrypt.hash(password, salt);    // hash includes the salt; safe to store in DB
};

// Never compare passwords with ===. bcrypt.compare() extracts the salt
// embedded in the stored hash, re-runs the same hashing rounds on the
// candidate password, and does a timing-safe equality check — preventing
// timing-attack side-channels that a naive string compare would expose.
const comparePassword = async (password, hash) => bcrypt.compare(password, hash);

const isEmailValid = (email) => typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const getPasswordPolicyError = (password, strong = false) => {
  if (!password || typeof password !== 'string') return 'Password is required.';
  if (strong) {
    if (password.length < 12) return 'Password must be at least 12 characters.';
    if (!/[A-Z]/.test(password)) return 'Password must include an uppercase letter.';
    if (!/[a-z]/.test(password)) return 'Password must include a lowercase letter.';
    if (!/[0-9]/.test(password)) return 'Password must include a number.';
    if (!/[^A-Za-z0-9]/.test(password)) return 'Password must include a special character.';
  } else {
    if (password.length < 8) return 'Password must be at least 8 characters.';
  }
  return null;
};

const generateTempPassword = (length = 12) => {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const symbols = '!@#$%^&*()-_=+[]{}|;:,.<>?';
  const all = upper + lower + numbers + symbols;

  const pick = (chars) => chars[Math.floor(Math.random() * chars.length)];
  let password = [pick(upper), pick(lower), pick(numbers), pick(symbols)];
  while (password.length < length) password.push(pick(all));
  return password.sort(() => Math.random() - 0.5).join('');
};

const generateToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

const generateSerialNo = async (Model, field = 'serialNo') => {
  const last = await Model.findOne({}, { [field]: 1 }).sort({ [field]: -1 });
  const max = last ? parseInt(last[field] || '0') : 0;
  return String(max + 1).padStart(6, '0');
};

const logAudit = async (userId, userName, role, action, description) => {
  try {
    await AuditLog.create({
      _id: generateId('A'),
      userId, user: userName || 'System', role: role || 'system',
      action, description,
      timestamp: new Date(),
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

module.exports = { generateId, hashPassword, comparePassword, isEmailValid, getPasswordPolicyError, generateTempPassword, generateToken, generateSerialNo, logAudit };
