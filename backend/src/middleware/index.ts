// Authentication middleware
export {
  authenticateToken,
  requireRole,
  requirePermission,
  AuthenticatedRequest,
  JWTPayload
} from './auth';

// Error handling middleware
export {
  errorHandler,
  notFoundHandler,
  asyncHandler,
  CustomError,
  createValidationError,
  createAuthError,
  createForbiddenError,
  createNotFoundError
} from './errorHandler';

// Request logging middleware
export {
  requestId,
  httpLogger,
  detailedRequestLogger,
  securityRequestLogger,
  largeRequestLogger,
  suspiciousActivityLogger
} from './requestLogger';