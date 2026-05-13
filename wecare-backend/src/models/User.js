const mongoose = require('mongoose');

const transform = (_, ret) => { ret.id = ret._id; delete ret._id; delete ret.__v; return ret; };

const userSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  name: String,
  username: { type: String, unique: true },
  email: { type: String, unique: true },
  password: String,
  role: { type: String, enum: ['admin', 'coordinator', 'director', 'member'], default: 'member' },
  active: { type: Boolean, default: true },
  memberId: { type: String, default: null },
  photo: { type: String, default: null },
  lastLogin: { type: Date, default: null },
}, { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' }, toJSON: { transform } });

module.exports = mongoose.model('User', userSchema);
