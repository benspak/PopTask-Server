const mongoose = require('mongoose');
require('dotenv').config();

async function fixShareTokenIndex() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('Connected to MongoDB');

    const db = mongoose.connection.db;
    const collection = db.collection('projects');

    // Drop the existing shareToken index
    try {
      await collection.dropIndex('shareToken_1');
      console.log('Dropped existing shareToken index');
    } catch (error) {
      console.log('No existing shareToken index to drop');
    }

    // Create the new sparse index
    await collection.createIndex({ shareToken: 1 }, { sparse: true });
    console.log('Created new sparse shareToken index');

    // Verify the index was created
    const indexes = await collection.indexes();
    const shareTokenIndex = indexes.find(index =>
      index.key && index.key.shareToken === 1
    );

    if (shareTokenIndex) {
      console.log('ShareToken index verified:', {
        key: shareTokenIndex.key,
        sparse: shareTokenIndex.sparse,
        unique: shareTokenIndex.unique
      });
    } else {
      console.log('ShareToken index not found');
    }

    console.log('Migration completed successfully');

  } catch (error) {
    console.error('Error fixing shareToken index:', error);
  } finally {
    await mongoose.connection.close();
    console.log('Disconnected from MongoDB');
  }
}

fixShareTokenIndex();
