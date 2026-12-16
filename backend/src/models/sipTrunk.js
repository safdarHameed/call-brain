const mongoose = require('mongoose');

const sipTrunkSchema = new mongoose.Schema(
  {
    trunkSid: {
      type: String,
      required: true,
      unique: true,
    },
    friendlyName: {
      type: String,
      required: true,
    },
    terminationUri: {
      type: String,
      required: true,
    },
    authUsername: {
      type: String,
      required: true,
    },
    authPassword: {
      type: String,
      required: true,
    },
    provider: {
      type: String,
      enum: ['retell', 'vapi'],
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    assignedPhoneNumbers: [{
      phoneNumberSid: String,
      phoneNumber: String,
      assignedAt: {
        type: Date,
        default: Date.now,
      },
    }],
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('SipTrunk', sipTrunkSchema);