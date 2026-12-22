import { Router } from 'express';
import { checkPrice } from '../controllers/priceCheckController.js';

const router = Router();

router.post('/', checkPrice);

export default router;
