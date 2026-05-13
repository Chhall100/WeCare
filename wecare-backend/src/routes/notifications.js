const express = require('express');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { generateId } = require('../utils/helpers');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyToken, async (req, res) => {
  try {
    const items = await Notification.find({ userId: req.user.id }).sort({ createdAt: -1 });
    res.json(items.map(n => n.toJSON()));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', verifyToken, async (req, res) => {
  try {
    const { recipientRole, userId, ...rest } = req.body;
    const created = [];
    if (recipientRole) {
      const targets = await User.find({ role: recipientRole, active: true }, { _id: 1 });
      for (const t of targets) {
        const n = await Notification.create({ _id: generateId('N'), userId: t._id, ...rest, read: false });
        created.push(n.toJSON());
      }
    } else if (userId) {
      const n = await Notification.create({ _id: generateId('N'), userId, ...rest, read: false });
      created.push(n.toJSON());
    }
    res.status(201).json(created[0] || null);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.put('/:id/mark-read', verifyToken, async (req, res) => {
  try {
    await Notification.findByIdAndUpdate(req.params.id, { read: true });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/mark-all-read', verifyToken, async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.user.id }, { read: true });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.delete('/:id', verifyToken, async (req, res) => {
  try {
    await Notification.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
