const mongoose = require('mongoose');

/**
 * Connect to MongoDB using Mongoose and configure global query sanitization.
 * @param {string} [uri] Optional MongoDB connection URI (defaults to process.env.MONGODB_URI)
 * @returns {Promise<typeof mongoose>}
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is not defined in environment variables.');
  }

  // Strip $-prefixed filter operators passed directly into Mongoose queries
  mongoose.set('sanitizeFilter', true);
  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });

  if (process.env.NODE_ENV !== 'test') {
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  }

  return conn;
}

module.exports = connectDB;
