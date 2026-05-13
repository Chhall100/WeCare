const mongoose = require('mongoose');

const transform = (_, ret) => { ret.id = ret._id; delete ret._id; delete ret.__v; return ret; };

const auditLogSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: String,
  user: String,
  role: String,
  action: String,
  description: String,
  ip: { type: String, default: 'localhost' },
  timestamp: { type: Date, default: Date.now },
}, { toJSON: { transform } });

module.exports = mongoose.model('AuditLog', auditLogSchema);
