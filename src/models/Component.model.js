// Mongoose schema for UI components

const mongoose = require('mongoose');
const { Schema, Types } = mongoose;

const ComponentSchema = new Schema(
  {
    title: { type: String, required: true },
    type: { type: String, required: true },
    language: { type: String, required: true },
    code: { type: String, required: true },

    // Multi-code support for different technologies
    htmlCode: { type: String },
    cssCode: { type: String },
    tailwindCode: { type: String },

    preview: { type: String },
    createdBy: { type: Types.ObjectId, ref: 'User', required: true },

    // Creator status from submission
    creatorStatus: {
      type: String,
      enum: ['original', 'found', 'modified']
    },

    // Metadata
    views: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },
    comments: { type: Number, default: 0 },
    bookmarks: { type: Number, default: 0 },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

module.exports = mongoose.model('Component', ComponentSchema);