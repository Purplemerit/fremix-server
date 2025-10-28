// server/src/models/BugReport.model.js

const mongoose = require('mongoose');
const { Schema } = mongoose;

const BugReportSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: true,
      maxlength: 2000,
    },
    username: {
      type: String,
      trim: true,
      default: null,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

BugReportSchema.index({ user: 1 });

module.exports = mongoose.model('BugReport', BugReportSchema);