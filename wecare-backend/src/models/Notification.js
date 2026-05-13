const mongoose = require('mongoose');

const transform = (_, ret) => { ret.id = ret._id; delete ret._id; delete ret.__v; return ret; };

const notificationSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  userId: String,
  title: String,
  message: String,
  type: { type: String, default: 'info' },
  read: { type: Boolean, default: false },
}, { timestamps: { createdAt: 'createdAt', updatedAt: false }, toJSON: { transform } });

module.exports = mongoose.model('Notification', notificationSchema);
