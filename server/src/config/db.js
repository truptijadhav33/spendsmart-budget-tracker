import mongoose from 'mongoose';

export async function connectDB(uri) {
  if (typeof uri !== 'string' || uri.trim() === '') {
    throw new Error('MONGODB_URI is not set');
  }

  await mongoose.connect(uri.trim(), { serverSelectionTimeoutMS: 5000 });
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
