import './setup';
import request from 'supertest';
import express from 'express';
import graphRoutes from '../routes/graph';

// Mock the services
jest.mock('../services/neo4j.service');
jest.mock('../services/graph-analysis.service');
jest.mock('../services/auditService');
jest.mock('../middleware/rbac', () => ({
  requirePermission: jest.fn(() => (req: any, res: any, next: any) => next()),
  Resource: {
    GRAPH: 'graph'
  },
  Action: {
    READ: 'read',
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete'
  }
}));

import { neo4jService } from '../services/neo4j.service';
import { graphAnalysisService } from '../services/graph-analysis.service';

const mockNeo4jService = neo4jService as jest.Mocked<typeof neo4jService>;
const mockGraphAnalysisService = graphAnalysisService as jest.Mocked<typeof graphAnalysisService>;

// Create test app
const app = express();
app.use(express.json());

// Mock authentication middleware
app.use((req: any, res, next) => {
  req.user = {
    id: 'test-user-id',
    username: 'testuser',
    role: 'supporter',
    permissions: ['graph:read', 'graph:create', 'graph:update', 'graph:delete']
  };
  next();
});

app.use('/api/graph', graphRoutes);

describe('Graph API Routes', () => {
  beforeAll(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    jest.restoreAllMocks();
  });

  describe('GET /api/graph/network/:clientId', () => {
    it('対象者の支援ネットワークを取得できること', async () => {
      const mockNetwork = {
        nodes: [
          {
            id: 'client-1',
            type: 'Client',
            properties: {
              name: '田中太郎',
              age: 25,
              supportLevel: 3
            }
          },
          {
            id: 'supporter-1',
            type: 'Supporter',
            properties: {
              name: '佐藤花子',
              role: '生活支援員',
              organization: 'あおぞら作業所'
            }
          },
          {
            id: 'facility-1',
            type: 'Facility',
            properties: {
              name: 'あおぞら作業所',
              type: '就労継続支援B型',
              address: '北九州市小倉北区'
            }
          }
        ],
        relationships: [
          {
            id: 'rel-1',
            startNodeId: 'supporter-1',
            endNodeId: 'client-1',
            type: 'SUPPORTS',
            properties: {
              since: '2023-01-01',
              supportType: '生活支援',
              frequency: '週3回'
            }
          },
          {
            id: 'rel-2',
            startNodeId: 'client-1',
            endNodeId: 'facility-1',
            type: 'USES_SERVICE',
            properties: {
              since: '2023-02-01',
              frequency: '週5日',
              serviceType: '就労継続支援B型'
            }
          }
        ],
        metadata: {
          totalNodes: 3,
          totalRelationships: 2,
          lastUpdated: new Date().toISOString()
        }
      };

      mockNeo4jService.getSupportNetwork.mockResolvedValue(mockNetwork);

      const response = await request(app)
        .get('/api/graph/network/client-1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.nodes).toHaveLength(3);
      expect(response.body.data.relationships).toHaveLength(2);
      expect(response.body.data.nodes[0].properties.name).toBe('田中太郎');
    });

    it('存在しない対象者で404エラーが返されること', async () => {
      mockNeo4jService.getSupportNetwork.mockResolvedValue(null);

      const response = await request(app)
        .get('/api/graph/network/non-existent-id')
        .expect(404);

      expect(response.body.error).toBe('Not Found');
    });
  });

  describe('POST /api/graph/nodes', () => {
    it('新しいノードを作成できること', async () => {
      const newNode = {
        type: 'Supporter',
        properties: {
          name: '山田次郎',
          role: '相談支援専門員',
          organization: '北九州市障害福祉課',
          phone: '093-582-2453',
          email: 'yamada@kitakyushu.lg.jp'
        }
      };

      const mockCreatedNode = {
        id: 'supporter-2',
        ...newNode
      };

      mockNeo4jService.createNode.mockResolvedValue(mockCreatedNode);

      const response = await request(app)
        .post('/api/graph/nodes')
        .send(newNode)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe('supporter-2');
      expect(response.body.data.properties.name).toBe('山田次郎');
    });

    it('バリデーションエラーで400エラーが返されること', async () => {
      const invalidNode = {
        type: 'InvalidType',
        properties: {}
      };

      const response = await request(app)
        .post('/api/graph/nodes')
        .send(invalidNode)
        .expect(400);

      expect(response.body.error).toBe('Validation Error');
    });
  });

  describe('POST /api/graph/relationships', () => {
    it('新しい関係性を作成できること', async () => {
      const newRelationship = {
        startNodeId: 'supporter-2',
        endNodeId: 'client-1',
        type: 'SUPPORTS',
        properties: {
          since: '2024-01-01',
          supportType: '相談支援',
          frequency: '月2回',
          notes: '計画相談支援を実施'
        }
      };

      const mockCreatedRelationship = {
        id: 'rel-3',
        ...newRelationship
      };

      mockNeo4jService.createRelationship.mockResolvedValue(mockCreatedRelationship);

      const response = await request(app)
        .post('/api/graph/relationships')
        .send(newRelationship)
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe('rel-3');
      expect(response.body.data.properties.supportType).toBe('相談支援');
    });
  });

  describe('PUT /api/graph/nodes/:nodeId', () => {
    it('ノードを更新できること', async () => {
      const updateData = {
        properties: {
          name: '山田次郎',
          role: '主任相談支援専門員',
          phone: '093-582-2454'
        }
      };

      const mockUpdatedNode = {
        id: 'supporter-2',
        type: 'Supporter',
        ...updateData
      };

      mockNeo4jService.updateNode.mockResolvedValue(mockUpdatedNode);

      const response = await request(app)
        .put('/api/graph/nodes/supporter-2')
        .send(updateData)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.properties.role).toBe('主任相談支援専門員');
    });
  });

  describe('DELETE /api/graph/nodes/:nodeId', () => {
    it('ノードを削除できること', async () => {
      mockNeo4jService.deleteNode.mockResolvedValue(undefined);

      const response = await request(app)
        .delete('/api/graph/nodes/supporter-2')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('ノードを削除しました');
    });
  });

  describe('POST /api/graph/query', () => {
    it('Cypherクエリを実行できること', async () => {
      const cypherQuery = {
        query: 'MATCH (c:Client)-[r:SUPPORTS]-(s:Supporter) WHERE c.id = $clientId RETURN c, r, s',
        parameters: { clientId: 'client-1' }
      };

      const mockQueryResult = {
        records: [
          {
            c: { id: 'client-1', name: '田中太郎' },
            r: { type: 'SUPPORTS', since: '2023-01-01' },
            s: { id: 'supporter-1', name: '佐藤花子' }
          }
        ],
        summary: {
          queryType: 'r',
          counters: {},
          resultAvailableAfter: 5,
          resultConsumedAfter: 2
        }
      };

      mockNeo4jService.executeQuery.mockResolvedValue(mockQueryResult);

      const response = await request(app)
        .post('/api/graph/query')
        .send(cypherQuery)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.records).toHaveLength(1);
    });

    it('危険なクエリが拒否されること', async () => {
      const dangerousQuery = {
        query: 'MATCH (n) DELETE n',
        parameters: {}
      };

      const response = await request(app)
        .post('/api/graph/query')
        .send(dangerousQuery)
        .expect(400);

      expect(response.body.error).toBe('Forbidden Query');
    });
  });

  describe('GET /api/graph/analysis/:clientId', () => {
    it('支援体制分析を取得できること', async () => {
      const mockAnalysis = {
        clientId: 'client-1',
        networkSize: 8,
        supportDensity: 0.75,
        centralityScores: {
          'supporter-1': 0.85,
          'facility-1': 0.60,
          'government-1': 0.45
        },
        supportGaps: [
          {
            area: '医療連携',
            severity: 'medium',
            recommendation: '医療機関との連携強化が必要'
          }
        ],
        redundancy: {
          critical: ['supporter-1'],
          backup: ['supporter-3', 'facility-2']
        },
        recommendations: [
          {
            type: 'add_connection',
            description: '医療ソーシャルワーカーとの連携を追加',
            priority: 'high'
          }
        ]
      };

      mockGraphAnalysisService.analyzeSupportNetwork.mockResolvedValue(mockAnalysis);

      const response = await request(app)
        .get('/api/graph/analysis/client-1')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.networkSize).toBe(8);
      expect(response.body.data.supportGaps).toHaveLength(1);
    });
  });

  describe('GET /api/graph/export/:clientId', () => {
    it('グラフデータをエクスポートできること', async () => {
      const mockExportData = {
        format: 'json',
        data: {
          nodes: [],
          relationships: []
        },
        metadata: {
          exportedAt: new Date().toISOString(),
          clientId: 'client-1'
        }
      };

      mockNeo4jService.exportNetwork.mockResolvedValue(mockExportData);

      const response = await request(app)
        .get('/api/graph/export/client-1?format=json')
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.format).toBe('json');
    });
  });
});