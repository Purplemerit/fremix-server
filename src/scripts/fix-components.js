// Migration script to fix components with invalid comments/likedBy fields
// Run this with: node src/scripts/fix-components.js

require('dotenv').config();
const mongoose = require('mongoose');
const Component = require('../models/Component.model');

async function fixComponents() {
  try {
    // Connect to MongoDB
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/fremix';
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');

    // Find all components where comments or likedBy are not arrays
    const result = await Component.updateMany(
      {
        $or: [
          { comments: { $type: 'number' } },
          { comments: { $type: 'string' } },
          { comments: { $exists: false } },
          { likedBy: { $type: 'number' } },
          { likedBy: { $type: 'string' } },
          { likedBy: { $exists: false } }
        ]
      },
      {
        $set: {
          comments: [],
          likedBy: []
        }
      }
    );

    console.log(`Fixed ${result.modifiedCount} components`);

    // Verify the fix
    const invalidComponents = await Component.countDocuments({
      $or: [
        { comments: { $not: { $type: 'array' } } },
        { likedBy: { $not: { $type: 'array' } } }
      ]
    });

    if (invalidComponents > 0) {
      console.warn(`Warning: ${invalidComponents} components still have invalid data`);
    } else {
      console.log('All components have valid data structure');
    }

    await mongoose.connection.close();
    console.log('Migration completed successfully');
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

// Run the migration
fixComponents();
