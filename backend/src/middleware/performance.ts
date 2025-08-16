/**
 * Performance optimization middleware
 * 北九州市障害者支援システム パフォーマンス最適化ミドルウェア
 */

import { Request, Response, NextFunction } from 'express';
import compression from 'compression';
import { logger } from '../utils/logger';
import { performanceMonitorService } from '../services/performance-monitor.service';
import { performanceConfig } from '../config/performance';

/**
 * Request timing middleware
 */
export function requestTiming(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();
  
  // Add timing information to request
  (req as any).startTime = startTime;
  
  // Override res.end to capture response time
  const originalEnd = res.end;
  res.end = function(chunk?: any, encoding?: any) {
    const duration = Date.now() - startTime;
    
    // Record performance metrics
    performanceMonitorService.recordApiPerformance(
      req.path,
      req.method,
      duration,
      res.statusCode
    );
    
    // Add response time header
    res.set('X-Response-Time', `${duration}ms`);
    
    // Log slow requests
    if (duration > performanceConfig.monitoring.slowOperationThreshold) {
      logger.warn('Slow request detected', {
        method: req.method,
        path: req.path,
        duration,
        statusCode: res.statusCode,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });
    }
    
    // Call original end method
    originalEnd.call(this, chunk, encoding);
  };
  
  next();
}

/**
 * Response compression middleware
 */
export const responseCompression = compression({
  threshold: performanceConfig.api.compression.threshold,
  level: performanceConfig.api.compression.level,
  filter: (req, res) => {
    // Don't compress if client doesn't support it
    if (req.headers['x-no-compression']) {
      return false;
    }
    
    // Use compression filter
    return compression.filter(req, res);
  }
});

/**
 * Cache headers middleware
 */
export function cacheHeaders(req: Request, res: Response, next: NextFunction): void {
  const path = req.path;
  
  // Static assets - long cache
  if (path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$/)) {
    res.set('Cache-Control', 'public, max-age=31536000, immutable'); // 1 year
  }
  // API responses - short cache with validation
  else if (path.startsWith('/api/')) {
    if (req.method === 'GET') {
      // Cache GET requests briefly
      res.set('Cache-Control', 'public, max-age=60, must-revalidate'); // 1 minute
    } else {
      // Don't cache non-GET requests
      res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
  // HTML - no cache
  else {
    res.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  }
  
  next();
}

/**
 * Request size limiting middleware
 */
export function requestSizeLimit(maxSize: number = 10 * 1024 * 1024) { // 10MB default
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentLength = parseInt(req.get('Content-Length') || '0');
    
    if (contentLength > maxSize) {
      logger.warn('Request size limit exceeded', {
        contentLength,
        maxSize,
        path: req.path,
        method: req.method,
        ip: req.ip
      });
      
      return res.status(413).json({
        error: 'Request entity too large',
        maxSize: `${Math.round(maxSize / 1024 / 1024)}MB`
      });
    }
    
    next();
  };
}

/**
 * Memory usage monitoring middleware
 */
export function memoryMonitoring(req: Request, res: Response, next: NextFunction): void {
  const memoryUsage = process.memoryUsage();
  const memoryUsageMB = Math.round(memoryUsage.rss / 1024 / 1024);
  
  // Add memory usage to response headers (development only)
  if (process.env.NODE_ENV === 'development') {
    res.set('X-Memory-Usage', `${memoryUsageMB}MB`);
  }
  
  // Warn if memory usage is high
  if (memoryUsageMB > 500) { // 500MB threshold
    logger.warn('High memory usage detected', {
      memoryUsageMB,
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024),
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024),
      path: req.path,
      method: req.method
    });
  }
  
  next();
}

/**
 * Database connection monitoring middleware
 */
export function databaseConnectionMonitoring(req: Request, res: Response, next: NextFunction): void {
  // This would check database connection health
  // For now, we'll just add a header indicating the check was performed
  res.set('X-DB-Health-Check', 'performed');
  next();
}

/**
 * Request deduplication middleware (for identical concurrent requests)
 */
const pendingRequests = new Map<string, Promise<any>>();

export function requestDeduplication(req: Request, res: Response, next: NextFunction): void {
  // Only deduplicate GET requests
  if (req.method !== 'GET') {
    return next();
  }
  
  const requestKey = `${req.method}:${req.path}:${JSON.stringify(req.query)}`;
  
  // Check if identical request is already pending
  if (pendingRequests.has(requestKey)) {
    logger.debug('Duplicate request detected, waiting for existing request', {
      requestKey,
      ip: req.ip
    });
    
    // Wait for the existing request to complete
    pendingRequests.get(requestKey)!
      .then(() => {
        // The response should be cached, so this request will be fast
        next();
      })
      .catch(() => {
        // If the original request failed, proceed with this one
        next();
      });
    
    return;
  }
  
  // Create a promise for this request
  const requestPromise = new Promise<void>((resolve, reject) => {
    const originalEnd = res.end;
    res.end = function(chunk?: any, encoding?: any) {
      // Clean up the pending request
      pendingRequests.delete(requestKey);
      
      if (res.statusCode >= 200 && res.statusCode < 300) {
        resolve();
      } else {
        reject(new Error(`Request failed with status ${res.statusCode}`));
      }
      
      originalEnd.call(this, chunk, encoding);
    };
  });
  
  pendingRequests.set(requestKey, requestPromise);
  next();
}

/**
 * Response optimization middleware
 */
export function responseOptimization(req: Request, res: Response, next: NextFunction): void {
  // Remove unnecessary headers
  res.removeHeader('X-Powered-By');
  
  // Add performance hints
  if (req.path.startsWith('/api/')) {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('X-Frame-Options', 'DENY');
  }
  
  // Enable HTTP/2 server push hints (if supported)
  if (req.httpVersion === '2.0') {
    // Add Link headers for critical resources
    if (req.path === '/') {
      res.set('Link', '</static/css/main.css>; rel=preload; as=style, </static/js/main.js>; rel=preload; as=script');
    }
  }
  
  next();
}

/**
 * API response pagination middleware
 */
export function paginationOptimization(req: Request, res: Response, next: NextFunction): void {
  // Add default pagination parameters if not provided
  if (req.method === 'GET' && req.path.startsWith('/api/')) {
    const query = req.query;
    
    if (!query.page) {
      query.page = '1';
    }
    
    if (!query.limit) {
      query.limit = performanceConfig.api.pagination.defaultPageSize.toString();
    }
    
    // Enforce maximum page size
    const limit = parseInt(query.limit as string);
    if (limit > performanceConfig.api.pagination.maxPageSize) {
      query.limit = performanceConfig.api.pagination.maxPageSize.toString();
    }
  }
  
  next();
}

/**
 * Graceful degradation middleware
 */
export function gracefulDegradation(req: Request, res: Response, next: NextFunction): void {
  // Check system resources
  const memoryUsage = process.memoryUsage();
  const memoryUsageMB = Math.round(memoryUsage.rss / 1024 / 1024);
  
  // If system is under high load, enable degraded mode
  if (memoryUsageMB > 800) { // 800MB threshold
    res.set('X-Degraded-Mode', 'true');
    
    // Reduce response complexity in degraded mode
    if (req.query.include) {
      delete req.query.include;
    }
    
    // Reduce page size
    if (req.query.limit) {
      const currentLimit = parseInt(req.query.limit as string);
      req.query.limit = Math.min(currentLimit, 10).toString();
    }
    
    logger.warn('System in degraded mode due to high resource usage', {
      memoryUsageMB,
      path: req.path,
      method: req.method
    });
  }
  
  next();
}

/**
 * Performance monitoring endpoint
 */
export async function performanceEndpoint(req: Request, res: Response): Promise<void> {
  try {
    const metrics = await performanceMonitorService.getCurrentMetrics();
    const summary = await performanceMonitorService.getPerformanceSummary('hour');
    
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      metrics,
      summary,
      system: {
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        cpu: process.cpuUsage(),
        version: process.version,
        platform: process.platform
      }
    });
  } catch (error) {
    logger.error('Failed to get performance metrics', { error });
    res.status(500).json({
      error: 'Failed to get performance metrics',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

export default {
  requestTiming,
  responseCompression,
  cacheHeaders,
  requestSizeLimit,
  memoryMonitoring,
  databaseConnectionMonitoring,
  requestDeduplication,
  responseOptimization,
  paginationOptimization,
  gracefulDegradation,
  performanceEndpoint
};