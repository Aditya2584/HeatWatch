import crypto from 'node:crypto';
import { config } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const canonicalHash = (value) =>
  crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');

export const createConfirmationService = (options = {}) => {
  const ttlMs = options.ttlMs || config.chat.confirmationTtlMs;
  const now = options.now || (() => Date.now());
  const pendingOperations = new Map();

  const createPendingOperation = ({
    conversationId,
    toolName,
    args,
    estimatedCostNote = null,
  }) => {
    const confirmationId = crypto.randomUUID();
    const clonedArgs = structuredClone(args || {});
    const createdAt = now();
    const expiresAt = createdAt + ttlMs;

    const record = {
      confirmationId,
      conversationId,
      toolName,
      args: clonedArgs,
      argsHash: canonicalHash(clonedArgs),
      estimatedCostNote,
      status: 'PENDING',
      createdAt,
      expiresAt,
      activityId: null,
      actualCostCredits: null,
    };

    pendingOperations.set(confirmationId, record);

    return {
      confirmationId,
      toolName,
      args: structuredClone(clonedArgs),
      estimatedCostNote,
      expiresAt: new Date(expiresAt).toISOString(),
    };
  };

  const getValidPending = (confirmationId, conversationId) => {
    if (!confirmationId || typeof confirmationId !== 'string') {
      throw new AppError('Valid confirmationId is required', 400);
    }

    const record = pendingOperations.get(confirmationId);
    if (!record) {
      throw new AppError('Pending operation not found', 404);
    }

    if (conversationId && record.conversationId !== conversationId) {
      throw new AppError(
        'Confirmation does not belong to this conversation',
        403
      );
    }

    if (record.status === 'CANCELLED') {
      throw new AppError('Pending operation was cancelled', 409);
    }

    if (record.status === 'EXECUTING' || record.status === 'EXECUTED') {
      throw new AppError(
        'Pending operation has already been executed',
        409
      );
    }

    if (now() > record.expiresAt) {
      record.status = 'EXPIRED';
      throw new AppError('Confirmation request has expired', 410);
    }

    if (canonicalHash(record.args) !== record.argsHash) {
      throw new AppError('Pending operation integrity check failed', 400);
    }

    return record;
  };

  const lockForExecution = ({ confirmationId, conversationId, approved }) => {
    if (approved !== true) {
      throw new AppError('Explicit approved: true confirmation is required', 400);
    }

    const record = getValidPending(confirmationId, conversationId);
    record.status = 'EXECUTING';

    return {
      confirmationId: record.confirmationId,
      conversationId: record.conversationId,
      toolName: record.toolName,
      args: structuredClone(record.args),
    };
  };

  const markExecuted = (
    confirmationId,
    { activityId = null, actualCostCredits = null } = {}
  ) => {
    const record = pendingOperations.get(confirmationId);
    if (!record) return;
    record.status = 'EXECUTED';
    record.activityId = activityId;
    record.actualCostCredits = actualCostCredits;
  };

  const cancelOperation = ({ confirmationId, conversationId }) => {
    const record = getValidPending(confirmationId, conversationId);
    record.status = 'CANCELLED';
    return {
      confirmationId: record.confirmationId,
      toolName: record.toolName,
      status: record.status,
    };
  };

  const getOperation = (confirmationId) => {
    const record = pendingOperations.get(confirmationId);
    return record ? { ...record } : null;
  };

  return {
    createPendingOperation,
    lockForExecution,
    markExecuted,
    cancelOperation,
    getOperation,
  };
};

export const confirmationService = createConfirmationService();
