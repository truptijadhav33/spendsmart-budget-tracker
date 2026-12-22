import express from 'express';
import budgetRoutes from './routes/budgetRoutes.js';
import expenseRoutes from './routes/expenseRoutes.js';
import priceCheckRoutes from './routes/priceCheckRoutes.js';
import summaryRoutes from './routes/summaryRoutes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();

app.disable('x-powered-by');
app.use(express.json());
app.use('/api/expenses', expenseRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/summary', summaryRoutes);
app.use('/api/price-check', priceCheckRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
