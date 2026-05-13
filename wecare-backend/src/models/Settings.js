const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  coverageLimit: { type: Number, default: 150000 },
  memberConsultLimit: { type: Number, default: 24 },
  dependentConsultLimit: { type: Number, default: 4 },
  loaValidityDays: { type: Number, default: 7 },
  lowBalanceThreshold: { type: Number, default: 30000 },
  programYearStart: { type: String, default: 'January' },
  orgName: { type: String, default: 'Wesleyan University — Philippines' },
  primaryContact: { type: String, default: 'Maria Santos' },
  primaryEmail: { type: String, default: 'wecare@wup.edu.ph' },
  requireMFA: { type: Boolean, default: false },
  autoLogout: { type: Boolean, default: true },
  strongPasswords: { type: Boolean, default: true },
  auditAllActions: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('Settings', settingsSchema);
