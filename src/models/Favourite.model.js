// [`server/src/models/Favourite.model.js`](server/src/models/Favourite.model.js:1)
const mongoose = require('mongoose');

const FavouriteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    component: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Component',
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false,
  }
);

// Compound index to prevent duplicates
FavouriteSchema.index({ user: 1, component: 1 }, { unique: true });

module.exports = mongoose.model('Favourite', FavouriteSchema);