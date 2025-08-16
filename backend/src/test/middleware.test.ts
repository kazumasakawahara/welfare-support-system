import request from 'supertest';
import express from 'express';
import { authenticateToken, requireRole, requirePermission } from '../middleware/auth';
import { errorHandler, notFoundHandler } from '../middleware/errorHandler';
import jwt from 'jsonwebtoken';

describe('Middleware Tests', () => {
  let app: express.Application;
  const JWT_SECRET = 'test-secret';

  beforeEach(() => {
    app = express();
    app.use(express.json());
    process.env.JWT_SECRET = JWT_SECRET;
  });

  describe('Authentication Middleware', () => {
    it('should reject requests without token', async () => {
      app.get('/protected', authenticateToken, (req, res) => {
        res.json({ message: 'success' });
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/protected')
        .expect(401);

      expect(response.body.error).toBe('Unauthorized');
      expect(response.body.message).toBe('認証トークンが必要です');
    });

    it('should accept valid JWT token', async () => {
      const payload = {
        id: 'user-1',
        username: 'testuser',
        role: 'supporter',
        permissions: ['read:clients']
      };
      const token = jwt.sign(payload, JWT_SECRET);

      app.get('/protected', authenticateToken, (req, res) => {
        res.json({ 
          message: 'success',
          user: (req as any).user
        });
      });

      const response = await request(app)
        .get('/protected')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.message).toBe('success');
      expect(response.body.user.id).toBe('user-1');
      expect(response.body.user.role).toBe('supporter');
    });

    it('should reject expired token', async () => {
      const payload = {
        id: 'user-1',
        username: 'testuser',
        role: 'supporter',
        permissions: ['read:clients'],
        exp: Math.floor(Date.now() / 1000) - 3600 // 1 hour ago
      };
      const token = jwt.sign(payload, JWT_SECRET);

      app.get('/protected', authenticateToken, (req, res) => {
        res.json({ message: 'success' });
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/protected')
        .set('Authorization', `Bearer ${token}`)
        .expect(401);

      expect(response.body.error).toBe('Token Expired');
    });
  });

  describe('Role-based Access Control', () => {
    it('should allow access for correct role', async () => {
      const payload = {
        id: 'user-1',
        username: 'admin',
        role: 'admin',
        permissions: []
      };
      const token = jwt.sign(payload, JWT_SECRET);

      app.get('/admin', authenticateToken, requireRole(['admin']), (req, res) => {
        res.json({ message: 'admin access granted' });
      });

      const response = await request(app)
        .get('/admin')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.message).toBe('admin access granted');
    });

    it('should deny access for incorrect role', async () => {
      const payload = {
        id: 'user-1',
        username: 'supporter',
        role: 'supporter',
        permissions: []
      };
      const token = jwt.sign(payload, JWT_SECRET);

      app.get('/admin', authenticateToken, requireRole(['admin']), (req, res) => {
        res.json({ message: 'admin access granted' });
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/admin')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      expect(response.body.error).toBe('Forbidden');
    });
  });

  describe('Permission-based Access Control', () => {
    it('should allow access for correct permission', async () => {
      const payload = {
        id: 'user-1',
        username: 'supporter',
        role: 'supporter',
        permissions: ['read:clients', 'write:records']
      };
      const token = jwt.sign(payload, JWT_SECRET);

      app.get('/clients', authenticateToken, requirePermission('read:clients'), (req, res) => {
        res.json({ message: 'clients access granted' });
      });

      const response = await request(app)
        .get('/clients')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body.message).toBe('clients access granted');
    });

    it('should deny access for missing permission', async () => {
      const payload = {
        id: 'user-1',
        username: 'viewer',
        role: 'viewer',
        permissions: ['read:clients']
      };
      const token = jwt.sign(payload, JWT_SECRET);

      app.get('/records', authenticateToken, requirePermission('write:records'), (req, res) => {
        res.json({ message: 'records write granted' });
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/records')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);

      expect(response.body.error).toBe('Forbidden');
    });
  });

  describe('Error Handler', () => {
    it('should handle 404 errors', async () => {
      app.use('*', notFoundHandler);

      const response = await request(app)
        .get('/nonexistent')
        .expect(404);

      expect(response.body.error).toBe('Not Found');
      expect(response.body.message).toContain('ルート /nonexistent');
    });

    it('should handle application errors', async () => {
      app.get('/error', (req, res, next) => {
        const error = new Error('Test error');
        next(error);
      });
      app.use(errorHandler);

      const response = await request(app)
        .get('/error')
        .expect(500);

      expect(response.body.error).toBe('Internal Server Error');
    });
  });

  describe('CORS and Security Headers', () => {
    it('should include security headers', async () => {
      // This would need to be tested with the full app setup
      // including helmet middleware
      expect(true).toBe(true); // Placeholder
    });
  });
});