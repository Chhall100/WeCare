const express = require('express');
const User = require('../models/User');
const Member = require('../models/Member');
const Settings = require('../models/Settings');
const { generateId, hashPassword, comparePassword, isEmailValid, getPasswordPolicyError, generateToken, logAudit } = require('../utils/helpers');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ $or: [{ username }, { email: username }] });

    // Return the same error message whether the username or the password is wrong.
    // Distinct messages ("user not found" vs "wrong password") would let an attacker
    // enumerate valid usernames via automated probing.
    if (!user) return res.status(401).json({ error: 'Invalid username or password.' });
    if (!user.active) return res.status(403).json({ error: 'Your account has been disabled. Contact IT Administrator.' });

    // comparePassword() hashes the candidate with the salt stored inside user.password
    // and compares in constant time — bcrypt.compare() never short-circuits on mismatch,
    // so response timing reveals nothing about where the comparison failed.
    const match = await comparePassword(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid username or password.' });

    if (user.role === 'member' && user.memberId) {
      const member = await Member.findById(user.memberId);
      if (!member || member.approvalStatus !== 'Approved') {
        return res.status(403).json({ error: 'Your account is awaiting coordinator approval.' });
      }
    }

    await User.findByIdAndUpdate(user._id, { lastLogin: new Date() });
    const token = generateToken({ id: user._id, role: user.role, name: user.name, memberId: user.memberId });
    await logAudit(user._id, user.name, user.role, 'Login', `${user.name} signed in`);

    res.json({
      token,
      user: { id: user._id, name: user.name, role: user.role, email: user.email, memberId: user.memberId, photo: user.photo }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/register', async (req, res) => {
  try {
    const settings = await Settings.findOne();
    const strongPasswords = settings?.strongPasswords ?? true;
    const { name, email, phone, employeeId, department, age, gender, civilStatus, password, photo, dependents = [] } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Name is required.' });
    if (!email?.trim() || !isEmailValid(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (!employeeId?.trim()) return res.status(400).json({ error: 'Employee ID is required.' });
    if (!department?.trim()) return res.status(400).json({ error: 'Department is required.' });
    if (!phone?.trim()) return res.status(400).json({ error: 'Phone is required.' });
    if (!password) return res.status(400).json({ error: 'Password is required.' });
    const passwordError = getPasswordPolicyError(password, strongPasswords);
    if (passwordError) return res.status(400).json({ error: passwordError });

    const username = email.split('@')[0].toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const existing = await User.findOne({ $or: [{ username }, { email: email.trim().toLowerCase() }] });
    if (existing) return res.status(400).json({ error: 'Username or email already registered.' });

    const existingMember = await Member.findOne({ employeeId: employeeId.trim() });
    if (existingMember) return res.status(400).json({ error: 'Employee ID already registered.' });

    // Hash BEFORE persisting. The plain-text password must never touch the database.
    // hashPassword() calls bcrypt.genSalt(10) internally so each registration
    // gets its own unique salt — identical passwords hash to different values.
    const hashedPassword = await hashPassword(password);
    const memberId = generateId('M');
    const userId = generateId('U');

    await Member.create({
      _id: memberId, employeeId: employeeId.trim(), name: name.trim(), email: email.trim().toLowerCase(), phone: phone.trim(), department: department.trim(),
      age: parseInt(age, 10) || null, gender: gender || 'Female', civilStatus: civilStatus || 'Single',
      photo: photo || null, status: 'Permanent', active: true,
      approvalStatus: 'Pending',
      dependents: dependents.map(d => ({ _id: generateId('D'), name: d.name, relationship: d.relationship, age: parseInt(d.age, 10) || null, photo: d.photo || null })),
    });

    await User.create({
      _id: userId, name: name.trim(), username, email: email.trim().toLowerCase(), password: hashedPassword,
      role: 'member', active: true, memberId, photo: photo || null,
    });

    await logAudit(userId, name.trim(), 'member', 'Register', `New member registration: ${name.trim()}`);
    res.status(201).json({ success: true, message: 'Registration submitted. Awaiting coordinator approval.' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/change-password', verifyToken, async (req, res) => {
  try {
    const settings = await Settings.findOne();
    const strongPasswords = settings?.strongPasswords ?? true;
    const { currentPassword, newPassword } = req.body;
    if (!newPassword) return res.status(400).json({ error: 'New password is required.' });
    const passwordError = getPasswordPolicyError(newPassword, strongPasswords);
    if (passwordError) return res.status(400).json({ error: passwordError });

    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    // Re-verify the current password before allowing a change. Without this
    // check an attacker with a stolen session token could silently take over
    // the account by replacing the password without knowing the original.
    const match = await comparePassword(currentPassword, user.password);
    if (!match) return res.status(400).json({ error: 'Current password is incorrect.' });
    await User.findByIdAndUpdate(req.user.id, { password: await hashPassword(newPassword) });
    await logAudit(req.user.id, req.user.name, req.user.role, 'Password Change', `${req.user.name} changed password`);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/update-photo', verifyToken, async (req, res) => {
  try {
    const { photo } = req.body;
    await User.findByIdAndUpdate(req.user.id, { photo });
    if (req.user.memberId) await Member.findByIdAndUpdate(req.user.memberId, { photo });
    await logAudit(req.user.id, req.user.name, req.user.role, 'Update', 'Profile photo updated');
    res.json({ photo });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
