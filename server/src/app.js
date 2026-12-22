import express from 'express';
import expenseRoutes from './routes/expenseRoutes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();

app.disable('x-powered-by');
app.use(express.json());
app.use('/api/expenses', expenseRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
