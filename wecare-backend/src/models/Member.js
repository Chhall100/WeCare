const mongoose = require('mongoose');

const transform = (_, ret) => { ret.id = ret._id; delete ret._id; delete ret.__v; return ret; };

const dependentSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  name: String,
  relationship: String,
  age: Number,
  photo: { type: String, default: null },
}, { _id: false, toJSON: { transform } });

const memberSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  employeeId: { type: String, unique: true },
  name: String,
  email: String,
  phone: String,
  department: String,
  age: Number,
  gender: String,
  civilStatus: String,
  dateHired: String,
  status: { type: String, default: 'Permanent' },
  photo: { type: String, default: null },
  active: { type: Boolean, default: true },
  approvalStatus: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  approvedBy: { type: String, default: null },
  approvedAt: { type: Date, default: null },
  rejectionReason: { type: String, default: null },
  dependents: [dependentSchema],
}, { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' }, toJSON: { transform } });

module.exports = mongoose.model('Member', memberSchema);
