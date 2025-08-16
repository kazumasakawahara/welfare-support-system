import request from 'supertest';
import { app } from '../index';
import { neo4jService } from '../services/neo4j.service';
import { databaseService } from '../services/database.service';

describe('Graph API Endpoints', () => {
  let authToken: string;
  let testClientId: string;

  beforeAll(async () => {
    // Setup test database connections
    await databaseService.connect();
    await neo4jService.connect();
    
    // Create test user and get auth token
    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({
        username: 'testuser',
        password: 'testpass'
      });
    
    authToken = loginResponse.body.data.token;
    
    // Create test client in Neo4j
    testClientId = 'test-client-001';
    await neo4jService.upsertClient({
      id: testClientId,
      clientCode: 'TC001',
      name: 'テスト太郎',
      birthDate: '1990-01-01',
      gender: 'male',
      district: 'KOKURA_KITA',
      handbookType: 'intellectual',
      handbookGrade: 'B1',
      supportLevel: 3
    });
  });

  afterAll(async () => {
    // Cleanup test data
    if (process.env.NODE_ENV === 'test') {
      await neo4jService.clearAllData();
    }
    await neo4jService.disconnect();
    await databaseService.disconnect();
  });

  describe('GET /api/graph/support-network/:clientId', () => {
    it('should return support network for valid client', async () => {
      const response = await request(app)
        .get(`/api/graph/support-network/${testClientId}`)
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('nodes');
      expect(response.body.data).toHaveProperty('relationships');
      expect(response.body.data).toHaveProperty('metadata');
    });

    it('should return 404 for non-existent client', async () => {
      const response = await request(app)
        .get('/api/graph/support-network/non-existent-id')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404);

      expect(response.body.error).toBe('Not Found');
    });

    it('should return 401 without authentication', async () => {
      await request(app)
        .get(`/api/graph/support-network/${testClientId}`)
        .expect(401);
    });
  });

  describe('POST /api/graph/query', () => {
    it('should execute safe Cypher query', async () => {
      const response = await request(app)
        .post('/api/graph/query')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: 'MATCH (c:Client) RETURN count(c) as clientCount',
          parameters: {}
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('records');
    });

    it('should block dangerous queries', async () => {
      const response = await request(app)
        .post('/api/graph/query')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: 'MATCH (n) DELETE n',
          parameters: {}
        })
        .expect(403);

      expect(response.body.error).toBe('Forbidden');
    });
  });

  describe('POST /api/graph/nodes', () => {
    it('should create new node', async () => {
      const nodeData = {
        id: 'test-supporter-001',
        name: 'テスト支援者',
        role: '生活支援員',
        facility: 'テスト事業所'
      };

      const response = await request(app)
        .post('/api/graph/nodes')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          nodeType: 'Supporter',
          nodeData
        })
        .expect(201);

      expect(response.body.success).toBe(true);
    });

    it('should reject invalid node type', async () => {
      const response = await request(app)
        .post('/api/graph/nodes')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          nodeType: 'InvalidType',
          nodeData: { id: 'test' }
        })
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('GET /api/graph/facilities', () => {
    it('should return facilities list', async () => {
      const response = await request(app)
        .get('/api/graph/facilities')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should filter by district', async () => {
      const response = await request(app)
        .get('/api/graph/facilities?district=KOKURA_KITA')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
    });
  });

  describe('GET /api/graph/export/json', () => {
    it('should export graph data as JSON', async () => {
      const response = await request(app)
        .get('/api/graph/export/json')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('metadata');
      expect(response.body).toHaveProperty('data');
      expect(response.headers['content-type']).toContain('application/json');
    });
  });

  describe('GET /api/graph/statistics', () => {
    it('should return graph statistics', async () => {
      const response = await request(app)
        .get('/api/graph/statistics')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('overview');
      expect(response.body.data).toHaveProperty('nodeTypes');
      expect(response.body.data).toHaveProperty('relationshipTypes');
    });
  });
});