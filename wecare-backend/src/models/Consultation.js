const mongoose = require('mongoose');

const transform = (_, ret) => { ret.id = ret._id; delete ret._id; delete ret.__v; return ret; };

const consultationSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  serialNo: String,
  memberId: String,
  dependentId: { type: String, default: null },
  date: String,
  patientType: String,
  chiefComplaints: String,
  peFindings: String,
  plan: String,
  diagnosis: String,
  physician: String,
  status: { type: String, default: 'Pending' },
  documentUploaded: { type: Boolean, default: false },
  documentName: { type: String, default: null },
  requestedBy: String,
  approvedBy: { type: String, default: null },
  approvedAt: { type: Date, default: null },
}, { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' }, toJSON: { transform } });

module.exports = mongoose.model('Consultation', consultationSchema);
