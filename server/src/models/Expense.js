import mongoose from 'mongoose';
import { CATEGORIES, isValidDateString } from '../utils/validators.js';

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
        validator: (value) => Number.isFinite(value) && value > 0,
        message: 'amount must be greater than 0',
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
