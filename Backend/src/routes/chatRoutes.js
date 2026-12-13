import { Router } from 'express';
import {
  getTools,
  postCancel,
  postConfirm,
  postMessage,
} from '../controllers/chatController.js';

const router = Router();

router.post('/message', postMessage);
router.post('/confirm', postConfirm);
router.post('/cancel', postCancel);
router.get('/tools', getTools);

export default router;
