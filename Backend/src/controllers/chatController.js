import { aiOrchestratorService } from '../services/aiOrchestratorService.js';
import { AppError } from '../utils/AppError.js';

export const postMessage = async (req, res, next) => {
  try {
    const { conversationId, message } = req.body || {};
    if (typeof message !== 'string' || !message.trim()) {
      throw new AppError('Request body must include a non-empty message', 400);
    }

    const result = await aiOrchestratorService.handleUserMessage({
      conversationId,
      message,
    });

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const postConfirm = async (req, res, next) => {
  try {
    const { conversationId, confirmationId, approved } = req.body || {};
    if (!confirmationId) {
      throw new AppError('confirmationId is required', 400);
    }

    const result = await aiOrchestratorService.handleConfirm({
      conversationId,
      confirmationId,
      approved,
    });

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const postCancel = async (req, res, next) => {
  try {
    const { conversationId, confirmationId } = req.body || {};
    if (!confirmationId) {
      throw new AppError('confirmationId is required', 400);
    }

    const result = await aiOrchestratorService.handleCancel({
      conversationId,
      confirmationId,
    });

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const getTools = async (req, res, next) => {
  try {
    const tools = await aiOrchestratorService.getPublicTools();
    res.status(200).json({
      success: true,
      count: tools.length,
      tools,
    });
  } catch (error) {
    next(error);
  }
};
