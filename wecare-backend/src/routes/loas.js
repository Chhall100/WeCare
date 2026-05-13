const express = require('express');
const LOA = require('../models/LOA');
const { generateId, generateSerialNo, logAudit } = require('../utils/helpers');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyToken, async (req, res) => {
  try {
    const items = await LOA.find().sort({ dateIssued: -1 });
    res.json(items.map(l => l.toJSON()));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', verifyToken, async (req, res) => {
  try {
    const serialNo = await generateSerialNo(LOA);
    const item = await LOA.create({
      _id: `L-${serialNo}`, serialNo, ...req.body,
      status: 'Pending',
      dateIssued: req.body.dateIssued || new Date().toISOString().split('T')[0],
    });
    await logAudit(req.user.id, req.user.name, req.user.role, 'Create', `Created LOA ${item._id}`);
    res.status(201).json(item.toJSON());
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.put('/:id', verifyToken, async (req, res) => {
  try {
    const item = await LOA.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(item.toJSON());
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.post('/:id/approve', verifyToken, authorizeRoles('admin', 'coordinator', 'director'), async (req, res) => {
  try {
    const item = await LOA.findByIdAndUpdate(req.params.id,
      { status: 'Approved', approvedBy: req.user.name, approvedAt: new Date() }, { new: true }
    );
    await logAudit(req.user.id, req.user.name, req.user.role, 'Approve', `Approved LOA ${req.params.id}`);
    res.json(item.toJSON());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/reject', verifyToken, authorizeRoles('admin', 'coordinator', 'director'), async (req, res) => {
  try {
    const item = await LOA.findByIdAndUpdate(req.params.id,
      { status: 'Rejected', rejectionReason: req.body.reason || null, approvedBy: req.user.name, approvedAt: new Date() },
      { new: true }
    );
    await logAudit(req.user.id, req.user.name, req.user.role, 'Reject', `Rejected LOA ${req.params.id}`);
    res.json(item.toJSON());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/record-visit', verifyToken, async (req, res) => {
  try {
    const item = await LOA.findByIdAndUpdate(req.params.id,
      { status: 'Used', ...req.body }, { new: true }
    );
    await logAudit(req.user.id, req.user.name, req.user.role, 'Update', `Recorded visit for LOA ${req.params.id}`);
    res.json(item.toJSON());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
