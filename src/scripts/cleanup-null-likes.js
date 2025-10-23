// Script to clean up null values from likedBy arrays
// Run this with: node src/scripts/cleanup-null-likes.js

require('dotenv').config();
const mongoose = require('mongoose');
const Component = require('../models/Component.model');

async function cleanupNullLikes() {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/fremix';
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');

    // Find all components with null values in likedBy array
    const components = await Component.find({
      likedBy: null
    });

    console.log(`Found ${components.length} components with null values in likedBy array`);

    // Update each component to remove null values
    let updatedCount = 0;
    for (const component of components) {
      // Filter out null and undefined values
      const cleanedLikedBy = component.likedBy.filter(id => id != null);

      if (cleanedLikedBy.length !== component.likedBy.length) {
        component.likedBy = cleanedLikedBy;
        await component.save();
        updatedCount++;
        console.log(`Cleaned component ${component._id}: removed ${component.likedBy.length - cleanedLikedBy.length} null values`);
      }
    }

    console.log(`\nCleaned up ${updatedCount} components`);

    // Also use updateMany to catch any we missed
    const bulkResult = await Component.updateMany(
      {},
      { $pull: { likedBy: null } }
    );

    console.log(`Bulk update removed null values from ${bulkResult.modifiedCount} additional components`);

    await mongoose.connection.close();
    console.log('Cleanup completed successfully');
  } catch (error) {
    console.error('Cleanup failed:', error);
    process.exit(1);
  }
}

// Run the cleanup
cleanupNullLikes();
