const express = require('express');
const Member = require('../models/Member');
const User = require('../models/User');
const { generateId, hashPassword, isEmailValid, logAudit } = require('../utils/helpers');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyToken, async (req, res) => {
  try {
    const members = await Member.find().sort({ createdAt: -1 });
    res.json(members.map(m => m.toJSON()));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', verifyToken, authorizeRoles('admin', 'coordinator'), async (req, res) => {
  try {
    const { dependents = [], employeeId, name, email, phone, department, age, gender, civilStatus, photo, ...rest } = req.body;
    if (!employeeId?.trim()) return res.status(400).json({ error: 'Employee ID is required.' });
    if (!name?.trim()) return res.status(400).json({ error: 'Name is required.' });
    if (!email?.trim() || !isEmailValid(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (!phone?.trim()) return res.status(400).json({ error: 'Phone is required.' });
    if (!department?.trim()) return res.status(400).json({ error: 'Department is required.' });

    const existingMember = await Member.findOne({ $or: [{ employeeId: employeeId.trim() }, { email: email.trim().toLowerCase() }] });
    if (existingMember) return res.status(400).json({ error: 'Employee ID or email already registered.' });

    const member = await Member.create({
      _id: generateId('M'), employeeId: employeeId.trim(), name: name.trim(), email: email.trim().toLowerCase(), phone: phone.trim(), department: department.trim(),
      age: parseInt(age, 10) || null, gender: gender || 'Female', civilStatus: civilStatus || 'Single', photo: photo || null,
      active: true, approvalStatus: 'Approved', approvedBy: req.user.name, approvedAt: new Date(),
      dependents: dependents.map(d => ({ _id: generateId('D'), name: d.name, relationship: d.relationship, age: parseInt(d.age, 10) || null, photo: d.photo || null })),
      ...rest,
    });
    await logAudit(req.user.id, req.user.name, req.user.role, 'Create', `Created member: ${member.name}`);
    res.status(201).json(member.toJSON());
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.put('/:id', verifyToken, authorizeRoles('admin', 'coordinator'), async (req, res) => {
  try {
    const { dependents, ...rest } = req.body;
    const update = { ...rest };
    if (dependents !== undefined) {
      update.dependents = dependents.map(d => ({ _id: d.id || d._id || generateId('D'), ...d }));
    }
    const member = await Member.findByIdAndUpdate(req.params.id, update, { new: true });
    await logAudit(req.user.id, req.user.name, req.user.role, 'Update', `Updated member: ${member.name}`);
    res.json(member.toJSON());
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.delete('/:id', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const target = await Member.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'Member not found.' });
    await Member.findByIdAndDelete(req.params.id);
    const label = target.employeeId ? `${target.name} (${target.employeeId})` : target.name || req.params.id;
    await logAudit(req.user.id, req.user.name, req.user.role, 'Delete', `Deleted member: ${label}`);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/approve', verifyToken, authorizeRoles('admin', 'coordinator', 'director'), async (req, res) => {
  try {
    const member = await Member.findByIdAndUpdate(req.params.id,
      { approvalStatus: 'Approved', approvedBy: req.user.name, approvedAt: new Date() }, { new: true }
    );
    if (!member) return res.status(404).json({ error: 'Member not found.' });
    const existing = await User.findOne({ memberId: req.params.id });
    if (!existing) {
      const parts = member.name.trim().split(/\s+/);
      const username = (parts[0][0] + parts[parts.length - 1]).toLowerCase().replace(/[^a-z0-9]/g, '');
      await User.create({
        _id: generateId('U'), name: member.name, username, email: member.email,
        password: await hashPassword('member123'), role: 'member', active: true,
        memberId: member._id, photo: member.photo || null,
      });
    }
    await logAudit(req.user.id, req.user.name, req.user.role, 'Approve', `Approved member: ${member.name}`);
    res.json(member.toJSON());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/reject', verifyToken, authorizeRoles('admin', 'coordinator', 'director'), async (req, res) => {
  try {
    const member = await Member.findByIdAndUpdate(req.params.id,
      { approvalStatus: 'Rejected', rejectionReason: req.body.reason || null }, { new: true }
    );
    await logAudit(req.user.id, req.user.name, req.user.role, 'Reject', `Rejected member: ${member.name}`);
    res.json(member.toJSON());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
