// [`server/src/models/Favourite.model.js`](server/src/models/Favourite.model.js:1)
const mongoose = require('mongoose');

// Allow either a reference to a Component or embedded scraped data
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
      required: false,
    },
    scrapedComponent: {
      type: Object,
      required: false,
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

// Compound index to prevent duplicates for referenced components
FavouriteSchema.index({ user: 1, component: 1 }, { unique: true, partialFilterExpression: { component: { $exists: true } } });
// Prevent duplicates for scrapedComponent by unique hash if needed (not enforced here)

module.exports = mongoose.model('Favourite', FavouriteSchema);