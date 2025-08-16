import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { logger } from './utils/logger';
import { 
  requestId, 
  httpLogger, 
  detailedRequestLogger, 
  securityRequestLogger,
  largeRequestLogger,
  suspiciousActivityLogger 
} from './middleware/requestLogger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { 
  securityHeaders,
  sanitizeInput,
  detectSuspiciousActivityMiddleware,
  fileUploadSecurity,
  createRateLimit,
  corsOptions,
  securityAuditLogger,
  httpsRedirect,
  sessionSecurity
} from './middleware/security';
import { validateSecurityConfig } from './config/security';

// Load environment variables
dotenv.config();

// Validate required environment variables
const requiredEnvVars = ['JWT_SECRET', 'ENCRYPTION_KEY'];
const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
  console.error('Missing required environment variables:', missingEnvVars.join(', '));
  process.exit(1);
}

// Validate security configuration
const securityValidation = validateSecurityConfig();
if (!securityValidation.isValid) {
  console.error('Security configuration validation failed:');
  securityValidation.errors.forEach(error => console.error(`  - ${error}`));
  process.exit(1);
}

export const app = express();
const PORT = process.env.PORT || 3001;

// Trust proxy for accurate IP addresses
app.set('trust proxy', 1);

// HTTPS redirect (production only)
app.use(httpsRedirect);

// Security headers
app.use(securityHeaders);

// Helmet for additional security
app.use(helmet({
  contentSecurityPolicy: false, // CSPは独自実装を使用
  crossOriginEmbedderPolicy: false
}));

// CORS configuration with enhanced security
app.use(cors(corsOptions));

// Rate limiting with different limits for different endpoints
app.use('/api/auth', createRateLimit('auth'));
app.use('/api/attachments', createRateLimit('upload'));
app.use('/api/search', createRateLimit('search'));
app.use(createRateLimit('general'));

// Request logging middleware
app.use(requestId);
app.use(httpLogger);
app.use(detailedRequestLogger);
app.use(securityRequestLogger);
app.use(largeRequestLogger);
app.use(suspiciousActivityLogger);

// Security middleware
app.use(detectSuspiciousActivityMiddleware);
app.use(sanitizeInput);
app.use(securityAuditLogger);
app.use(sessionSecurity);
app.use(fileUploadSecurity);

// Body parsing middleware with configurable limits
const maxFileSize = process.env.MAX_FILE_SIZE || '10485760'; // 10MB default
const jsonLimit = `${Math.floor(parseInt(maxFileSize) / 1048576)}mb`; // Convert to MB

app.use(express.json({ 
  limit: jsonLimit,
  verify: (req, res, buf) => {
    // Log large payloads
    const threshold = 1024 * 1024; // 1MB
    if (buf.length > threshold) {
      logger.warn('Large JSON payload received', {
        size: buf.length,
        threshold,
        path: (req as express.Request).path,
        ip: (req as express.Request).ip,
        userAgent: (req as express.Request).get('User-Agent')
      });
    }
  }
}));
app.use(express.urlencoded({ extended: true, limit: jsonLimit }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  const healthData = {
    status: 'OK',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    version: '1.0.0',
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    system: {
      platform: process.platform,
      nodeVersion: process.version,
      arch: process.arch,
      pid: process.pid
    },
    config: {
      port: PORT,
      rateLimit: {
        windowMs: 15 * 60 * 1000, // 15 minutes
        maxRequests: 100
      },
      bodyLimit: jsonLimit
    }
  };

  logger.debug('Health check accessed', {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    requestId: (req as any).id
  });

  res.json(healthData);
});

// Basic API routes placeholder
app.get('/api', (req, res) => {
  const apiInfo = {
    message: '北九州市障害者支援システム API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      clients: '/api/clients',
      supportRecords: '/api/support-records',
      attachments: '/api/attachments',
      graph: '/api/graph',
      analytics: '/api/analytics',
      reports: '/api/reports',
    },
    documentation: '/api/docs',
    status: 'active'
  };

  logger.info('API info accessed', {
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  res.json(apiInfo);
});

// API routes
import authRoutes from './routes/auth';
import permissionsRoutes from './routes/permissions';
import clientRoutes from './routes/clients';
import graphRoutes from './routes/graph';
import supportRecordsRoutes from './routes/supportRecords';
import attachmentsRoutes from './routes/attachments';
import analyticsRoutes from './routes/analytics';
import reportsRoutes from './routes/reports';

// Mount routes
app.use('/api/auth', authRoutes);
app.use('/api/permissions', permissionsRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/graph', graphRoutes);
app.use('/api/support-records', supportRecordsRoutes);
app.use('/api/attachments', attachmentsRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/reports', reportsRoutes);

// 404 handler (must be before error handler)
app.use('*', notFoundHandler);

// Global error handling middleware (must be last)
app.use(errorHandler);

// Graceful shutdown handling
const gracefulShutdown = (signal: string) => {
  logger.info(`${signal} received, shutting down gracefully`);
  
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });

  // Force close after 30 seconds
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 30000);
};

// Start server
const server = app.listen(PORT, () => {
  logger.info('🚀 Server started', {
    port: PORT,
    environment: process.env.NODE_ENV || 'development',
    nodeVersion: process.version,
    timestamp: new Date().toISOString()
  });
  
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🏥 北九州市障害者支援システム API Server Started`);
  console.log(`📝 Logs are being written to ./logs/ directory`);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', {
    reason: reason instanceof Error ? reason.message : reason,
    stack: reason instanceof Error ? reason.stack : undefined,
    promise: promise.toString()
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', {
    message: error.message,
    stack: error.stack
  });
  
  // Exit gracefully
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

// Handle termination signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));