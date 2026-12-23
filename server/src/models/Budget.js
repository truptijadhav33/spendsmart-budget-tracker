import mongoose from 'mongoose';
import { isValidMonthString, isValidMoneyAmount, MAX_MONEY } from '../utils/validators.js';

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
        validator: isValidMoneyAmount,
        message: `amount must be greater than 0, up to ${MAX_MONEY}, with at most 2 decimal places`,
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const Budget = mongoose.model('Budget', budgetSchema);
