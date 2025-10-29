// Mongoose schema for component submissions awaiting approval

const mongoose = require('mongoose');
const { Schema, Types } = mongoose;

const ComponentSubmissionSchema = new Schema(
  {
    // Component details
    title: { type: String, required: true },
    componentType: { type: String, required: true }, // button, toggle, checkbox, etc.
    technology: {
      type: String,
      required: true,
      enum: ['css', 'tailwind']
    },

    // Code content
    htmlCode: { type: String },
    cssCode: { type: String },
    tailwindCode: { type: String },

    // Creator information
    createdBy: {
      type: Types.ObjectId,
      ref: 'User',
      required: true
    },
    creatorStatus: {
      type: String,
      required: true,
      enum: ['original', 'found', 'modified']
    },

    // Submission status
    status: {
      type: String,
      required: true,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    },

    // Admin review details
    reviewedBy: {
      type: Types.ObjectId,
      ref: 'User'
    },
    reviewedAt: { type: Date },
    reviewNotes: { type: String },

    // If approved, reference to created component
    approvedComponentId: {
      type: Types.ObjectId,
      ref: 'Component'
    },

    // Option selected at approval (for audit/history)
    publishOption: {
      type: String,
      enum: ['component', 'community'],
    }
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

// Indexes for efficient querying
ComponentSubmissionSchema.index({ status: 1, createdAt: -1 });
ComponentSubmissionSchema.index({ createdBy: 1 });

module.exports = mongoose.model('ComponentSubmission', ComponentSubmissionSchema);
