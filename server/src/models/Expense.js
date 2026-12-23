import mongoose from 'mongoose';
import { CATEGORIES, isValidDateString, isValidMoneyAmount, MAX_MONEY } from '../utils/validators.js';

const expenseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    amount: {
      type: Number,
      required: true,
      validate: {
        validator: isValidMoneyAmount,
        message: `amount must be greater than 0, up to ${MAX_MONEY}, with at most 2 decimal places`,
      },
    },
    category: {
      type: String,
      required: true,
      enum: CATEGORIES,
    },
    date: {
      type: String,
      required: true,
      validate: {
        validator: isValidDateString,
        message: 'date must be a valid date in YYYY-MM-DD format',
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

expenseSchema.index({ date: 1 });

export const Expense = mongoose.model('Expense', expenseSchema);
