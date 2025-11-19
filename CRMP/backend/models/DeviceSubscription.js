const mongoose = require('mongoose');

const deviceSubscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    token: {
      type: String,
      required: true,
      unique: true
    },
    platform: {
      type: String,
      enum: ['web', 'ios', 'android', 'other'],
      default: 'other'
    },
    deviceName: {
      type: String,
      trim: true,
      maxlength: 120
    },
    lastActiveAt: {
      type: Date,
      default: Date.now
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({})
    }
  },
  {
    timestamps: true
  }
);

deviceSubscriptionSchema.index({ user: 1, platform: 1 });

deviceSubscriptionSchema.statics.findTokensForUsers = async function (userIds) {
  if (!Array.isArray(userIds) || userIds.length === 0) return [];
  return this.find({ user: { $in: userIds } }).select('token');
};

module.exports = mongoose.model('DeviceSubscription', deviceSubscriptionSchema);
