import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(): Promise<void> {
  if (!env.mongodbUri) {
    throw new Error(
      'MONGODB_URI is not set in server/.env. Please add your MongoDB Atlas connection string.'
    );
  }
  await mongoose.connect(env.mongodbUri);
  console.log('▪ Connected to MongoDB (RITUAL database)');
}
