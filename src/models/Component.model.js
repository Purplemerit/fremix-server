// Mongoose schema for UI components

const mongoose = require('mongoose');
const { Schema, Types } = mongoose;

const ComponentSchema = new Schema(
  {
    title: { type: String, required: true },
    type: { type: String, required: true },
    language: { type: String, required: true },
    code: { type: String, required: true },
    preview: { type: String },
    createdBy: { type: Types.ObjectId, ref: 'User', required: true },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

module.exports = mongoose.model('Component', ComponentSchema);