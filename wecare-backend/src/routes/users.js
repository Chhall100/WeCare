const express = require('express');
const User = require('../models/User');
const Member = require('../models/Member');
const Settings = require('../models/Settings');
const { generateId, hashPassword, generateTempPassword, isEmailValid, getPasswordPolicyError, logAudit } = require('../utils/helpers');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const users = await User.find({}, { password: 0 }).sort({ createdAt: -1 });
    res.json(users.map(u => u.toJSON()));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const settings = await Settings.findOne();
    const strongPasswords = settings?.strongPasswords ?? true;
    const { password, role, username, email, name, ...rest } = req.body;

    if (!role) return res.status(400).json({ error: 'Role is required.' });
    if (!username?.trim()) return res.status(400).json({ error: 'Username is required.' });
    if (!email?.trim() || !isEmailValid(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (!name?.trim()) return res.status(400).json({ error: 'Full name is required.' });
    if (password) {
      const pwError = getPasswordPolicyError(password, strongPasswords);
      if (pwError) return res.status(400).json({ error: pwError });
    }

    const existingUser = await User.findOne({ $or: [{ username: username.trim() }, { email: email.trim().toLowerCase() }] });
    if (existingUser) return res.status(400).json({ error: 'Username or email already registered.' });

    let memberId = null;
    const userPayload = {
      _id: generateId('U'), username: username.trim(), email: email.trim().toLowerCase(), name: name.trim(), role, active: true,
      photo: rest.photo || null,
    };

    if (role === 'member') {
      const { employeeId, department, phone, age, gender, civilStatus, photo } = req.body;
      if (!employeeId?.trim() || !department?.trim() || !phone?.trim() || !age) {
        return res.status(400).json({ error: 'Missing required member profile fields.' });
      }
      const existingMember = await Member.findOne({ $or: [{ employeeId: employeeId.trim() }, { email: email.trim().toLowerCase() }] });
      if (existingMember) return res.status(400).json({ error: 'Employee ID or email already registered.' });

      const member = await Member.create({
        _id: generateId('M'), employeeId: employeeId.trim(), name: name.trim(), email: email.trim().toLowerCase(), phone: phone.trim(), department: department.trim(),
        age: parseInt(age, 10) || null, gender: gender || 'Female', civilStatus: civilStatus || 'Single',
        photo: photo || null, status: 'Permanent', active: true,
        approvalStatus: 'Approved', approvedBy: req.user.name, approvedAt: new Date(),
      });
      memberId = member._id;
      userPayload.memberId = memberId;
    }

    const tempPassword = password || generateTempPassword();
    userPayload.password = await hashPassword(tempPassword);

    const user = await User.create(userPayload);
    await logAudit(req.user.id, req.user.name, req.user.role, 'Create', `Created user: ${user.username || user.name}`);
    const { password: _, ...safe } = user.toJSON();
    res.status(201).json({ ...safe, tempPassword: password ? null : tempPassword });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/:id', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const settings = await Settings.findOne();
    const strongPasswords = settings?.strongPasswords ?? true;
    const { password, role, username, email, name, employeeId, department, phone, age, gender, civilStatus, photo, ...rest } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (username && username.trim() && username.trim() !== user.username) {
      const existingUser = await User.findOne({ username: username.trim(), _id: { $ne: user._id } });
      if (existingUser) return res.status(400).json({ error: 'Username already registered.' });
    }
    if (email && (email.trim() !== user.email)) {
      if (!isEmailValid(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
      const existingUser = await User.findOne({ email: email.trim().toLowerCase(), _id: { $ne: user._id } });
      if (existingUser) return res.status(400).json({ error: 'Email already registered.' });
    }

    const update = { ...rest };
    if (role) update.role = role;
    if (username) update.username = username.trim();
    if (email) update.email = email.trim().toLowerCase();
    if (name) update.name = name.trim();
    if (typeof req.body.active !== 'undefined') update.active = req.body.active;
    if (password) {
      const pwError = getPasswordPolicyError(password, strongPasswords);
      if (pwError) return res.status(400).json({ error: pwError });
      update.password = await hashPassword(password);
    }

    const targetRole = role || user.role;
    if (targetRole === 'member') {
      if (!employeeId?.trim() || !department?.trim() || !phone?.trim() || !age) {
        return res.status(400).json({ error: 'Missing required member profile fields.' });
      }
      const existingMember = await Member.findOne({ employeeId: employeeId.trim(), _id: { $ne: user.memberId } });
      if (existingMember) return res.status(400).json({ error: 'Employee ID already registered.' });

      if (user.memberId) {
        await Member.findByIdAndUpdate(user.memberId, {
          employeeId: employeeId.trim(), department: department.trim(), phone: phone.trim(),
          age: parseInt(age, 10) || null, gender: gender || 'Female', civilStatus: civilStatus || 'Single',
          photo: photo || null, name: name ? name.trim() : user.name,
          email: email ? email.trim().toLowerCase() : user.email,
        }, { new: true });
      } else {
        const member = await Member.create({
          _id: generateId('M'), employeeId: employeeId.trim(), department: department.trim(), phone: phone.trim(),
          age: parseInt(age, 10) || null, gender: gender || 'Female', civilStatus: civilStatus || 'Single',
          photo: photo || null, name: name ? name.trim() : user.name, email: email ? email.trim().toLowerCase() : user.email,
          status: 'Permanent', active: true, approvalStatus: 'Approved', approvedBy: req.user.name, approvedAt: new Date(),
        });
        update.memberId = member._id;
      }
    } else if (user.memberId && role && role !== 'member') {
      update.memberId = null;
    }

    const updatedUser = await User.findByIdAndUpdate(req.params.id, update, { new: true, projection: { password: 0 } });
    await logAudit(req.user.id, req.user.name, req.user.role, 'Update', `Updated user: ${updatedUser.username || updatedUser.name}`);
    res.json(updatedUser.toJSON());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    await User.findByIdAndDelete(req.params.id);
    const label = target.username ? `${target.name} (${target.username})` : target.name || req.params.id;
    await logAudit(req.user.id, req.user.name, req.user.role, 'Delete', `Deleted user: ${label}`);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
