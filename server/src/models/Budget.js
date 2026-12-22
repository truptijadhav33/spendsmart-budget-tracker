import mongoose from 'mongoose';
import { isValidMonthString } from '../utils/validators.js';

const budgetSchema = new mongoose.Schema(
  {
    month: {
      type: String,
      required: true,
      unique: true,
      validate: {
        validator: isValidMonthString,
        message: 'month must be in YYYY-MM format',
      },
    },
    amount: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isFinite(value) && value > 0,
        message: 'amount must be greater than 0',
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const Budget = mongoose.model('Budget', budgetSchema);
