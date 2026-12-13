import {
  getTaskStatus,
  submitHeatmapTask,
} from '../services/fortyguardService.js';
import { AppError } from '../utils/AppError.js';

const isPlainObject = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const VALID_ACTIVITY_ID_REGEX = /^[a-zA-Z0-9._-]+$/;

export const createHeatmapTask = async (req, res, next) => {
  try {
    const payload = req.body;

    if (!isPlainObject(payload) || Object.keys(payload).length === 0) {
      throw new AppError('Request body must be a non-empty JSON object', 400);
    }

    if (
      !isPlainObject(payload.polygon_aoi) ||
      !isPlainObject(payload.date_time) ||
      payload.granularity === undefined
    ) {
      throw new AppError(
        'Heatmap payload must include polygon_aoi, date_time, and granularity',
        400
      );
    }

    const { activityId } = await submitHeatmapTask(payload);

    res.status(202).json({
      success: true,
      message: 'Heatmap task submitted successfully',
      activityId,
    });
  } catch (error) {
    next(error);
  }
};

export const getHeatmapStatus = async (req, res, next) => {
  try {
    const { activityId } = req.params;

    if (
      typeof activityId !== 'string' ||
      !activityId.trim() ||
      !VALID_ACTIVITY_ID_REGEX.test(activityId.trim())
    ) {
      throw new AppError('Invalid activityId parameter', 400);
    }

    const taskStatus = await getTaskStatus(activityId.trim());

    res.status(200).json({
      success: true,
      ...taskStatus,
    });
  } catch (error) {
    next(error);
  }
};
