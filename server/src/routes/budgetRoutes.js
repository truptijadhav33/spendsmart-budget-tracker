import { Router } from 'express';
import { getBudget, setBudget } from '../controllers/budgetController.js';

const router = Router();

router.get('/', getBudget);
router.put('/', setBudget);

export default router;
