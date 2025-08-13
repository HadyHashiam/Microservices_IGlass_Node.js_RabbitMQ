const mongoose = require('mongoose');

const failedMessageSchema = new mongoose.Schema({
  userId: String,
  cartId: String,
  productId: String,
  amount: Number,
  orderId: String,
  queue: String,
  status: String,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('FailedMessage', failedMessageSchema);