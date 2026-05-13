const express = require('express');
const Consultation = require('../models/Consultation');
const { generateId, generateSerialNo, logAudit } = require('../utils/helpers');
const { verifyToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

router.get('/', verifyToken, async (req, res) => {
  try {
    const items = await Consultation.find().sort({ date: -1 });
    res.json(items.map(c => c.toJSON()));
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/', verifyToken, authorizeRoles('admin', 'coordinator', 'member'), async (req, res) => {
  try {
    const { memberId, dependentId, date, patientType, chiefComplaints, peFindings, plan, diagnosis, physician, requestedBy } = req.body;
    if (req.user.role === 'member' && memberId !== req.user.memberId) {
      return res.status(403).json({ error: 'You can only request consultations for your own account.' });
    }
    const serialNo = await generateSerialNo(Consultation);
    const item = await Consultation.create({
      _id: `C-${serialNo}`, serialNo, memberId, dependentId: dependentId || null,
      date, patientType, chiefComplaints, peFindings, plan, diagnosis, physician,
      status: 'Pending', requestedBy,
    });
    await logAudit(req.user.id, req.user.name, req.user.role, 'Create', `Created consultation ${item._id}`);
    res.status(201).json(item.toJSON());
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.put('/:id', verifyToken, authorizeRoles('admin', 'coordinator', 'member'), async (req, res) => {
  try {
    const current = await Consultation.findById(req.params.id);
    if (!current) return res.status(404).json({ error: 'Consultation not found.' });
    if (req.user.role === 'member' && current.memberId !== req.user.memberId) {
      return res.status(403).json({ error: 'You can only update your own consultations.' });
    }
    const isMember = req.user.role === 'member';
    const body = req.body;
    const update = {
      date: isMember ? current.date : (body.date ?? current.date),
      patientType: isMember ? current.patientType : (body.patientType ?? current.patientType),
      chiefComplaints: isMember ? current.chiefComplaints : (body.chiefComplaints ?? current.chiefComplaints),
      peFindings: isMember ? current.peFindings : (body.peFindings ?? current.peFindings),
      plan: isMember ? current.plan : (body.plan ?? current.plan),
      diagnosis: isMember ? current.diagnosis : (body.diagnosis ?? current.diagnosis),
      status: isMember ? current.status : (body.status ?? current.status),
      physician: isMember ? current.physician : (body.physician ?? current.physician),
      documentUploaded: body.documentUploaded ?? current.documentUploaded,
      documentName: body.documentName ?? current.documentName,
    };
    const item = await Consultation.findByIdAndUpdate(req.params.id, update, { new: true });
    await logAudit(req.user.id, req.user.name, req.user.role, 'Update', `Updated consultation ${req.params.id}`);
    res.json(item.toJSON());
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.delete('/:id', verifyToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const target = await Consultation.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'Consultation not found.' });
    await Consultation.findByIdAndDelete(req.params.id);
    const label = `${target._id} for member ${target.memberId || 'unknown'}`;
    await logAudit(req.user.id, req.user.name, req.user.role, 'Delete', `Deleted consultation: ${label}`);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:id/approve', verifyToken, authorizeRoles('admin', 'coordinator'), async (req, res) => {
  try {
    const item = await Consultation.findByIdAndUpdate(req.params.id,
      { status: 'Approved', approvedBy: req.user.name, approvedAt: new Date() }, { new: true }
    );
    await logAudit(req.user.id, req.user.name, req.user.role, 'Approve', `Approved consultation ${req.params.id}`);
    res.json(item.toJSON());
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
