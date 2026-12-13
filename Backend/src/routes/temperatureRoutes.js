import { Router } from 'express';
import {
  createHeatmapTask,
  getHeatmapStatus,
} from '../controllers/temperatureController.js';

const router = Router();

router.post('/heatmap', createHeatmapTask);
router.get('/status/:activityId', getHeatmapStatus);

export default router;
