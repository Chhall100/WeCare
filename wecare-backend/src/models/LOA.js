const mongoose = require('mongoose');

const transform = (_, ret) => { ret.id = ret._id; delete ret._id; delete ret.__v; return ret; };

const loaSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  serialNo: String,
  consultationId: String,
  memberId: String,
  hospital: String,
  procedures: String,
  approvedAmount: Number,
  requestingDoctor: String,
  clinicalImpression: String,
  rbPerDay: String,
  mbl: String,
  status: { type: String, default: 'Pending' },
  dateIssued: String,
  validity: { type: Number, default: 7 },
  approvedBy: { type: String, default: null },
  approvedAt: { type: Date, default: null },
  rejectionReason: { type: String, default: null },
  visitDate: { type: String, default: null },
  doctorSeen: { type: String, default: null },
  visitNotes: { type: String, default: null },
}, { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' }, toJSON: { transform } });

module.exports = mongoose.model('LOA', loaSchema);
