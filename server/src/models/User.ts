import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  email: string;
  username?: string;
  name: string;
  displayName?: string;
  passwordHash: string;
  avatarUrl: string;
  resetTokenHash?: string;
  resetTokenExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, lowercase: true, trim: true, sparse: true },
    name: { type: String, required: true, trim: true },
    displayName: { type: String, trim: true },
    passwordHash: { type: String, required: true },
    avatarUrl: { type: String, default: '' },
    resetTokenHash: { type: String },
    resetTokenExpires: { type: Date },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);
