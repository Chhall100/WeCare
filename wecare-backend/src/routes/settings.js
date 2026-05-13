const express = require('express');
const Settings = require('../models/Settings');
const { logAudit } = require('../utils/helpers');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyToken, async (req, res) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) settings = await Settings.create({});
    const obj = settings.toObject();
    delete obj._id; delete obj.__v; delete obj.createdAt; delete obj.updatedAt;
    res.json(obj);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const settings = await Settings.findOneAndUpdate({}, req.body, { new: true, upsert: true });
    await logAudit(req.user.id, req.user.name, req.user.role, 'Update', 'Updated system settings');
    const obj = settings.toObject();
    delete obj._id; delete obj.__v; delete obj.createdAt; delete obj.updatedAt;
    res.json(obj);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
