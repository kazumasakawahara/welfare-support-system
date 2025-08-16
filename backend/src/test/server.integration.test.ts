import request from 'supertest';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { requestId, httpLogger } from '../middleware/requestLogger';
import { errorHandler, notFoundHandler } from '../middleware/errorHandler';

describe('Server Integration Tests', () => {
  let app: express.Application;

  beforeEach(() => {
    // Recreate the main app setup
    app = express();
    
    // Security middleware
    app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false
    }));

    // CORS configuration
    app.use(cors({
      origin: ['http://localhost:3000', 'http://localhost:5173'],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      exposedHeaders: ['X-Request-ID']
    }));

    // Rate limiting
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100, // limit each IP to 100 requests per windowMs
      message: {
        error: 'Too Many Requests',
        message: 'リクエスト数が制限を超えました。しばらく待ってから再試行してください。'
      }
    });
    app.use(limiter);

    // Request logging
    app.use(requestId);

    // Body parsing
    app.use(express.json({ limit: '10mb' }));
    app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Health check endpoint
    app.get('/api/health', (req, res) => {
      res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        environment: 'test',
        version: '1.0.0'
      });
    });

    // API info endpoint
    app.get('/api', (req, res) => {
      res.json({
        message: '北九州市障害者支援システム API',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        status: 'active'
      });
    });

    // 404 handler
    app.use('*', notFoundHandler);

    // Error handler
    app.use(errorHandler);
  });

  describe('Health Check Endpoint', () => {
    it('should return health status', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.body.status).toBe('OK');
      expect(response.body.version).toBe('1.0.0');
      expect(response.body.environment).toBe('test');
      expect(response.body.timestamp).toBeDefined();
    });

    it('should include X-Request-ID header', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.headers['x-request-id']).toBeDefined();
      expect(typeof response.headers['x-request-id']).toBe('string');
    });
  });

  describe('API Info Endpoint', () => {
    it('should return API information', async () => {
      const response = await request(app)
        .get('/api')
        .expect(200);

      expect(response.body.message).toBe('北九州市障害者支援システム API');
      expect(response.body.version).toBe('1.0.0');
      expect(response.body.status).toBe('active');
    });
  });

  describe('CORS Headers', () => {
    it('should include CORS headers for allowed origins', async () => {
      const response = await request(app)
        .get('/api/health')
        .set('Origin', 'http://localhost:3000')
        .expect(200);

      expect(response.headers['access-control-allow-origin']).toBe('http://localhost:3000');
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('should handle preflight OPTIONS requests', async () => {
      const response = await request(app)
        .options('/api/health')
        .set('Origin', 'http://localhost:3000')
        .set('Access-Control-Request-Method', 'GET')
        .expect(204);

      expect(response.headers['access-control-allow-methods']).toContain('GET');
    });
  });

  describe('Security Headers', () => {
    it('should include security headers from helmet', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(response.headers['x-xss-protection']).toBe('0');
    });
  });

  describe('Rate Limiting', () => {
    it('should allow requests within limit', async () => {
      // Make a few requests
      for (let i = 0; i < 5; i++) {
        await request(app)
          .get('/api/health')
          .expect(200);
      }
    });

    // Note: Testing rate limit exceeded would require making 100+ requests
    // which is impractical for unit tests
  });

  describe('JSON Body Parsing', () => {
    it('should parse JSON request bodies', async () => {
      // Add route before 404 handler
      const testApp = express();
      testApp.use(express.json());
      testApp.post('/test-json', (req, res) => {
        res.json({ received: req.body });
      });

      const testData = { name: '田中太郎', age: 25 };

      const response = await request(testApp)
        .post('/test-json')
        .send(testData)
        .expect(200);

      expect(response.body.received).toEqual(testData);
    });

    it('should handle malformed JSON', async () => {
      const testApp = express();
      testApp.use(express.json());
      testApp.use(errorHandler);
      testApp.post('/test-json', (req, res) => {
        res.json({ received: req.body });
      });

      const response = await request(testApp)
        .post('/test-json')
        .set('Content-Type', 'application/json')
        .send('{ invalid json }')
        .expect(400);

      expect(response.body.error).toBe('Bad Request');
    });
  });

  describe('Error Handling', () => {
    it('should handle 404 for unknown routes', async () => {
      const response = await request(app)
        .get('/unknown-route')
        .expect(404);

      expect(response.body.error).toBe('Not Found');
      expect(response.body.message).toContain('ルート /unknown-route');
      expect(response.body.timestamp).toBeDefined();
      expect(response.body.path).toBe('/');
    });

    it('should handle application errors', async () => {
      const testApp = express();
      testApp.get('/test-error', (req, res, next) => {
        const error = new Error('テストエラー');
        next(error);
      });
      testApp.use(errorHandler);

      const response = await request(testApp)
        .get('/test-error')
        .expect(500);

      expect(response.body.error).toBe('Internal Server Error');
      expect(response.body.timestamp).toBeDefined();
    });
  });
});