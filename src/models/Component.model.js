// Mongoose schema for UI components

const mongoose = require('mongoose');
const { Schema, Types } = mongoose;

const ComponentSchema = new Schema(
  {
    title: { type: String, required: false },
    type: { type: String, required: true },
    language: { type: String, required: true },
    code: { type: String, required: false }, // Legacy field, optional when separate fields are provided

    // Multi-code support for different technologies
    htmlCode: { type: String },
    cssCode: { type: String },
    react: { type: String },
    tailwind: { type: String },

    preview: { type: String },
    createdBy: { type: Types.ObjectId, ref: 'User', required: true },

    // Section where the component is published: 'component' or 'community'
    publishSection: {
      type: String,
      enum: ['component', 'community'],
      default: 'component',
    },

    // Creator status from submission
    creatorStatus: {
      type: String,
      enum: ['original', 'found', 'modified']
    },

    // Metadata
    views: { type: Number, default: 0 },
    bookmarks: { type: Number, default: 0 },

    // Likes: array of user ObjectIds
    likedBy: [{ type: Types.ObjectId, ref: 'User' }],

    // Comments: array of { user, text, timestamp, replies }
    comments: [
      {
        user: { type: Types.ObjectId, ref: 'User', required: true },
        text: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        replies: [
          {
            user: { type: Types.ObjectId, ref: 'User', required: true },
            text: { type: String, required: true },
            timestamp: { type: Date, default: Date.now }
          }
        ]
      }
    ]
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

module.exports = mongoose.model('Component', ComponentSchema);