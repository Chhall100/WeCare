const express = require('express');
const AuditLog = require('../models/AuditLog');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyToken, authorizeRoles('admin', 'director'), async (req, res) => {
  try {
    const logs = await AuditLog.find().sort({ timestamp: -1 }).limit(1000);
    res.json(logs.map(l => l.toJSON()));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
