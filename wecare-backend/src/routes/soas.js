const express = require('express');
const SOA = require('../models/SOA');
const { generateId, logAudit } = require('../utils/helpers');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyToken, async (req, res) => {
  try {
    const items = await SOA.find().sort({ createdAt: -1 });
    res.json(items.map(s => s.toJSON()));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', verifyToken, authorizeRoles('admin', 'coordinator'), async (req, res) => {
  try {
    const { documents = [], fileDescriptions = [], lineItems = [], incompleteItems = [], ...rest } = req.body;
    const netAmt = (i) => Math.max(0, (Number(i.qty) || 0) * (Number(i.unitPrice) || 0) - (Number(i.discount) || 0));
    const byCategory = (cat) => lineItems.filter(i => i.category === cat).reduce((s, i) => s + netAmt(i), 0);
    const laboratory = byCategory('Laboratory');
    const xray = byCategory('Diagnostic Imaging');
    const medicines = byCategory('Drugs & Medicines');
    const professionalFee = byCategory('Professional Fee');
    const others = byCategory('Room & Board') + byCategory('Supplies') + byCategory('Emergency Room') + byCategory('Miscellaneous');
    const total = laboratory + xray + medicines + professionalFee + others;

    const item = await SOA.create({
      _id: generateId('S'), ...rest,
      laboratory, xray, medicines, professionalFee, others, total,
      lineItems, incompleteItems, status: 'Pending',
      uploadedBy: req.user.name, uploadedAt: new Date(),
      documents: documents.map((doc, i) => ({
        _id: generateId('SD'),
        fileName: doc.name || doc.fileName, fileType: doc.fileType || doc.type,
        fileSize: doc.fileSize || null, description: fileDescriptions[i] || '', data: doc.data || null,
      })),
    });
    await logAudit(req.user.id, req.user.name, req.user.role, 'Create', `Created SOA ${item._id}`);
    res.status(201).json(item.toJSON());
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.put('/:id', verifyToken, authorizeRoles('admin', 'coordinator'), async (req, res) => {
  try {
    const item = await SOA.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(item.toJSON());
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.post('/:id/approve', verifyToken, authorizeRoles('admin', 'coordinator', 'director'), async (req, res) => {
  try {
    const item = await SOA.findByIdAndUpdate(req.params.id,
      { status: 'Reviewed', reviewedBy: req.user.name, reviewedAt: new Date() }, { new: true }
    );
    await logAudit(req.user.id, req.user.name, req.user.role, 'Approve', `Reviewed SOA ${req.params.id}`);
    res.json(item.toJSON());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/reject', verifyToken, authorizeRoles('admin', 'coordinator', 'director'), async (req, res) => {
  try {
    const item = await SOA.findByIdAndUpdate(req.params.id,
      { status: 'Rejected', reviewedBy: req.user.name, reviewedAt: new Date() }, { new: true }
    );
    await logAudit(req.user.id, req.user.name, req.user.role, 'Reject', `Rejected SOA ${req.params.id}`);
    res.json(item.toJSON());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
