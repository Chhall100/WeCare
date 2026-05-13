const mongoose = require('mongoose');

const transform = (_, ret) => { ret.id = ret._id; delete ret._id; delete ret.__v; return ret; };

const lineItemSchema = new mongoose.Schema({
  category: String, description: String, doctor: String,
  qty: Number, unitPrice: Number, discount: { type: Number, default: 0 },
}, { _id: false });

const documentSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  fileName: String, fileType: String, fileSize: Number,
  description: String, data: String,
}, { _id: false, toJSON: { transform } });

const incompleteItemSchema = new mongoose.Schema({
  description: String, reason: String,
}, { _id: false });

const soaSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  memberId: String,
  loaId: String,
  dateUploaded: String,
  laboratory: { type: Number, default: 0 },
  xray: { type: Number, default: 0 },
  medicines: { type: Number, default: 0 },
  professionalFee: { type: Number, default: 0 },
  others: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  remarks: String,
  status: { type: String, default: 'Pending' },
  lineItems: [lineItemSchema],
  documents: [documentSchema],
  incompleteItems: [incompleteItemSchema],
  uploadedBy: String,
  uploadedAt: Date,
  reviewedBy: { type: String, default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' }, toJSON: { transform } });

module.exports = mongoose.model('SOA', soaSchema);
