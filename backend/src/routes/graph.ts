import { Router, Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { requirePermission, Resource, Action } from '../middleware/rbac';
import { asyncHandler } from '../middleware/errorHandler';
import { neo4jService } from '../services/neo4j.service';
import { auditLogger } from '../services/auditService';
import { logger } from '../utils/logger';
import { 
  uuidSchema,
  validateRequest 
} from '../utils/validation';

const router = Router();

/**
 * 対象者の支援ネットワーク取得
 * GET /api/graph/support-network/:clientId
 */
router.get('/support-network/:clientId',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    // クライアントIDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, req.params.clientId);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    try {
      const supportNetwork = await neo4jService.getSupportNetwork(req.params.clientId);

      await auditLogger.log({
        userId: req.user!.id,
        action: 'SUPPORT_NETWORK_VIEW',
        resource: Resource.CLIENT,
        resourceId: req.params.clientId,
        details: {
          nodeCount: supportNetwork.metadata.totalNodes,
          relationshipCount: supportNetwork.metadata.totalRelationships
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        data: supportNetwork,
        message: '支援ネットワークを取得しました'
      });
    } catch (error) {
      if (error instanceof Error && error.message.includes('not found')) {
        return res.status(404).json({
          error: 'Not Found',
          message: '対象者が見つかりません'
        });
      }
      throw error;
    }
  })
);

/**
 * Cypherクエリ実行エンドポイント
 * POST /api/graph/query
 */
router.post('/query',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { query, parameters = {} } = req.body;

    if (!query || typeof query !== 'string') {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'Cypherクエリが必要です'
      });
    }

    // セキュリティ: 危険なクエリをブロック
    const dangerousKeywords = ['DELETE', 'REMOVE', 'DROP', 'CREATE', 'MERGE', 'SET'];
    const upperQuery = query.toUpperCase();
    
    if (dangerousKeywords.some(keyword => upperQuery.includes(keyword))) {
      return res.status(403).json({
        error: 'Forbidden',
        message: '読み取り専用のクエリのみ許可されています'
      });
    }

    try {
      const result = await neo4jService.executeQuery(query, parameters);

      await auditLogger.log({
        userId: req.user!.id,
        action: 'CYPHER_QUERY_EXECUTE',
        resource: Resource.CLIENT,
        details: {
          query: query.substring(0, 200), // ログには最初の200文字のみ
          parameterKeys: Object.keys(parameters),
          recordCount: result.records.length
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        data: {
          records: result.records.map(record => record.toObject()),
          summary: {
            queryType: result.summary.queryType,
            counters: result.summary.counters,
            resultAvailableAfter: result.summary.resultAvailableAfter,
            resultConsumedAfter: result.summary.resultConsumedAfter
          }
        },
        message: 'クエリを実行しました'
      });
    } catch (error) {
      logger.error('Cypher query execution failed:', {
        query,
        parameters,
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(400).json({
        error: 'Query Error',
        message: 'クエリの実行に失敗しました'
      });
    }
  })
);

/**
 * グラフデータ作成・更新
 * POST /api/graph/nodes
 */
router.post('/nodes',
  requirePermission(Resource.CLIENT, Action.CREATE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { nodeType, nodeData } = req.body;

    if (!nodeType || !nodeData || !nodeData.id) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'ノードタイプとノードデータが必要です'
      });
    }

    // 許可されたノードタイプのみ作成可能
    const allowedNodeTypes = ['Client', 'Supporter', 'Service', 'Facility', 'Government'];
    if (!allowedNodeTypes.includes(nodeType)) {
      return res.status(400).json({
        error: 'Validation Error',
        message: '許可されていないノードタイプです'
      });
    }

    try {
      let result;
      
      switch (nodeType) {
        case 'Client':
          result = await neo4jService.upsertClient(nodeData);
          break;
        default:
          // 汎用的なノード作成
          const query = `
            MERGE (n:${nodeType} {id: $id})
            SET n += $properties
            SET n.updatedAt = datetime()
            RETURN n
          `;
          const queryResult = await neo4jService.executeQuery(query, {
            id: nodeData.id,
            properties: nodeData
          });
          result = queryResult.records[0]?.get('n');
      }

      await auditLogger.log({
        userId: req.user!.id,
        action: 'GRAPH_NODE_CREATE',
        resource: Resource.CLIENT,
        details: {
          nodeType,
          nodeId: nodeData.id,
          operation: 'upsert'
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        success: true,
        data: result,
        message: 'ノードを作成・更新しました'
      });
    } catch (error) {
      logger.error('Graph node creation failed:', {
        nodeType,
        nodeData,
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(500).json({
        error: 'Internal Error',
        message: 'ノードの作成に失敗しました'
      });
    }
  })
);

/**
 * 関係性作成・更新
 * POST /api/graph/relationships
 */
router.post('/relationships',
  requirePermission(Resource.CLIENT, Action.CREATE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { 
      fromId, 
      toId, 
      relationshipType, 
      properties = {} 
    } = req.body;

    if (!fromId || !toId || !relationshipType) {
      return res.status(400).json({
        error: 'Validation Error',
        message: '開始ノード、終了ノード、関係性タイプが必要です'
      });
    }

    // 許可された関係性タイプのみ作成可能
    const allowedRelationshipTypes = [
      'SUPPORTS', 'USES_SERVICE', 'WORKS_AT', 'MANAGES', 'COORDINATES_WITH', 'PROVIDES_SERVICE'
    ];
    
    if (!allowedRelationshipTypes.includes(relationshipType)) {
      return res.status(400).json({
        error: 'Validation Error',
        message: '許可されていない関係性タイプです'
      });
    }

    try {
      const query = `
        MATCH (from {id: $fromId})
        MATCH (to {id: $toId})
        MERGE (from)-[r:${relationshipType}]->(to)
        SET r += $properties
        SET r.updatedAt = datetime()
        RETURN r, from, to
      `;

      const result = await neo4jService.executeQuery(query, {
        fromId,
        toId,
        properties
      });

      if (result.records.length === 0) {
        return res.status(404).json({
          error: 'Not Found',
          message: '指定されたノードが見つかりません'
        });
      }

      await auditLogger.log({
        userId: req.user!.id,
        action: 'GRAPH_RELATIONSHIP_CREATE',
        resource: Resource.CLIENT,
        details: {
          fromId,
          toId,
          relationshipType,
          properties: Object.keys(properties)
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(201).json({
        success: true,
        data: {
          relationship: result.records[0].get('r'),
          fromNode: result.records[0].get('from'),
          toNode: result.records[0].get('to')
        },
        message: '関係性を作成・更新しました'
      });
    } catch (error) {
      logger.error('Graph relationship creation failed:', {
        fromId,
        toId,
        relationshipType,
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(500).json({
        error: 'Internal Error',
        message: '関係性の作成に失敗しました'
      });
    }
  })
);

/**
 * ノード削除
 * DELETE /api/graph/nodes/:nodeId
 */
router.delete('/nodes/:nodeId',
  requirePermission(Resource.CLIENT, Action.DELETE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { nodeId } = req.params;
    const { nodeType } = req.query;

    if (!nodeId) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'ノードIDが必要です'
      });
    }

    try {
      // ノード削除前に関連情報を取得
      const nodeQuery = `
        MATCH (n {id: $nodeId})
        OPTIONAL MATCH (n)-[r]-()
        RETURN n, count(r) as relationshipCount, labels(n) as labels
      `;
      
      const nodeResult = await neo4jService.executeQuery(nodeQuery, { nodeId });
      
      if (nodeResult.records.length === 0) {
        return res.status(404).json({
          error: 'Not Found',
          message: 'ノードが見つかりません'
        });
      }

      const nodeInfo = nodeResult.records[0];
      const relationshipCount = nodeInfo.get('relationshipCount').toNumber();
      const labels = nodeInfo.get('labels');

      // ノードと関係性を削除
      const deleteQuery = `
        MATCH (n {id: $nodeId})
        DETACH DELETE n
      `;
      
      await neo4jService.executeQuery(deleteQuery, { nodeId });

      await auditLogger.log({
        userId: req.user!.id,
        action: 'GRAPH_NODE_DELETE',
        resource: Resource.CLIENT,
        details: {
          nodeId,
          nodeLabels: labels,
          deletedRelationships: relationshipCount
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        message: 'ノードを削除しました',
        data: {
          deletedRelationships: relationshipCount
        }
      });
    } catch (error) {
      logger.error('Graph node deletion failed:', {
        nodeId,
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(500).json({
        error: 'Internal Error',
        message: 'ノードの削除に失敗しました'
      });
    }
  })
);

/**
 * 関係性削除
 * DELETE /api/graph/relationships
 */
router.delete('/relationships',
  requirePermission(Resource.CLIENT, Action.DELETE),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { fromId, toId, relationshipType } = req.body;

    if (!fromId || !toId || !relationshipType) {
      return res.status(400).json({
        error: 'Validation Error',
        message: '開始ノード、終了ノード、関係性タイプが必要です'
      });
    }

    try {
      const query = `
        MATCH (from {id: $fromId})-[r:${relationshipType}]->(to {id: $toId})
        DELETE r
        RETURN count(r) as deletedCount
      `;

      const result = await neo4jService.executeQuery(query, {
        fromId,
        toId
      });

      const deletedCount = result.records[0]?.get('deletedCount').toNumber() || 0;

      if (deletedCount === 0) {
        return res.status(404).json({
          error: 'Not Found',
          message: '指定された関係性が見つかりません'
        });
      }

      await auditLogger.log({
        userId: req.user!.id,
        action: 'GRAPH_RELATIONSHIP_DELETE',
        resource: Resource.CLIENT,
        details: {
          fromId,
          toId,
          relationshipType,
          deletedCount
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        message: '関係性を削除しました',
        data: {
          deletedCount
        }
      });
    } catch (error) {
      logger.error('Graph relationship deletion failed:', {
        fromId,
        toId,
        relationshipType,
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(500).json({
        error: 'Internal Error',
        message: '関係性の削除に失敗しました'
      });
    }
  })
);

/**
 * 北九州市内の支援事業所取得
 * GET /api/graph/facilities
 */
router.get('/facilities',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { district, serviceType } = req.query;

    try {
      let query = 'MATCH (f:Facility)';
      const parameters: { [key: string]: any } = {};
      const whereConditions: string[] = [];

      if (district) {
        whereConditions.push('f.district = $district');
        parameters.district = district;
      }

      if (serviceType) {
        whereConditions.push('f.serviceType = $serviceType');
        parameters.serviceType = serviceType;
      }

      if (whereConditions.length > 0) {
        query += ` WHERE ${whereConditions.join(' AND ')}`;
      }

      query += ' RETURN f ORDER BY f.facilityName LIMIT 100';

      const result = await neo4jService.executeQuery(query, parameters);
      const facilities = result.records.map(record => record.get('f').properties);

      await auditLogger.log({
        userId: req.user!.id,
        action: 'FACILITIES_SEARCH',
        resource: Resource.CLIENT,
        details: {
          district,
          serviceType,
          resultCount: facilities.length
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        data: facilities,
        message: '支援事業所一覧を取得しました'
      });
    } catch (error) {
      logger.error('Facilities search failed:', {
        district,
        serviceType,
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(500).json({
        error: 'Internal Error',
        message: '支援事業所の取得に失敗しました'
      });
    }
  })
);

/**
 * 複雑な関係性検索
 * POST /api/graph/search/relationships
 */
router.post('/search/relationships',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { 
      nodeType, 
      relationshipTypes = [], 
      depth = 2, 
      filters = {} 
    } = req.body;

    if (!nodeType) {
      return res.status(400).json({
        error: 'Validation Error',
        message: 'ノードタイプが必要です'
      });
    }

    // 深度制限（パフォーマンス保護）
    if (depth > 5) {
      return res.status(400).json({
        error: 'Validation Error',
        message: '検索深度は5以下にしてください'
      });
    }

    try {
      let query = `MATCH (start:${nodeType})`;
      const parameters: { [key: string]: any } = { depth };
      const whereConditions: string[] = [];

      // フィルター条件を追加
      Object.entries(filters).forEach(([key, value], index) => {
        whereConditions.push(`start.${key} = $filter${index}`);
        parameters[`filter${index}`] = value;
      });

      if (whereConditions.length > 0) {
        query += ` WHERE ${whereConditions.join(' AND ')}`;
      }

      // 関係性タイプフィルター
      let relationshipFilter = '';
      if (relationshipTypes.length > 0) {
        relationshipFilter = `:${relationshipTypes.join('|:')}`;
      }

      query += `
        CALL apoc.path.subgraphAll(start, {
          relationshipFilter: "${relationshipFilter}",
          maxLevel: $depth,
          limit: 1000
        })
        YIELD nodes, relationships
        RETURN nodes, relationships
      `;

      const result = await neo4jService.executeQuery(query, parameters);
      
      const searchResults = result.records.map(record => ({
        nodes: record.get('nodes').map((node: any) => ({
          id: node.properties.id,
          labels: node.labels,
          properties: node.properties
        })),
        relationships: record.get('relationships').map((rel: any) => ({
          id: rel.identity.toString(),
          type: rel.type,
          startNodeId: rel.start.toString(),
          endNodeId: rel.end.toString(),
          properties: rel.properties
        }))
      }));

      await auditLogger.log({
        userId: req.user!.id,
        action: 'COMPLEX_RELATIONSHIP_SEARCH',
        resource: Resource.CLIENT,
        details: {
          nodeType,
          relationshipTypes,
          depth,
          filterKeys: Object.keys(filters),
          resultCount: searchResults.length
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        data: searchResults,
        message: '関係性検索を実行しました'
      });
    } catch (error) {
      logger.error('Complex relationship search failed:', {
        nodeType,
        relationshipTypes,
        depth,
        filters,
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(500).json({
        error: 'Internal Error',
        message: '関係性検索に失敗しました'
      });
    }
  })
);

/**
 * 支援体制変更履歴取得
 * GET /api/graph/history/:clientId
 */
router.get('/history/:clientId',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { clientId } = req.params;
    const { startDate, endDate } = req.query;

    // クライアントIDをバリデーション
    const { error: idError } = validateRequest(uuidSchema, clientId);
    
    if (idError) {
      return res.status(400).json({
        error: 'Validation Error',
        message: idError
      });
    }

    try {
      const history = await neo4jService.getClientRelationshipHistory(clientId);

      // 日付フィルタリング
      let filteredHistory = history;
      if (startDate || endDate) {
        filteredHistory = history.filter(item => {
          const itemDate = new Date(item.since || item.updatedAt);
          const start = startDate ? new Date(startDate as string) : null;
          const end = endDate ? new Date(endDate as string) : null;
          
          if (start && itemDate < start) return false;
          if (end && itemDate > end) return false;
          return true;
        });
      }

      await auditLogger.log({
        userId: req.user!.id,
        action: 'SUPPORT_HISTORY_VIEW',
        resource: Resource.CLIENT,
        resourceId: clientId,
        details: {
          totalRecords: history.length,
          filteredRecords: filteredHistory.length,
          dateRange: { startDate, endDate }
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        data: {
          history: filteredHistory,
          summary: {
            totalRecords: history.length,
            filteredRecords: filteredHistory.length,
            relationshipTypes: [...new Set(filteredHistory.map(h => h.relationshipType))],
            timeRange: {
              earliest: filteredHistory.length > 0 ? 
                Math.min(...filteredHistory.map(h => new Date(h.since || h.updatedAt).getTime())) : null,
              latest: filteredHistory.length > 0 ? 
                Math.max(...filteredHistory.map(h => new Date(h.since || h.updatedAt).getTime())) : null
            }
          }
        },
        message: '支援体制変更履歴を取得しました'
      });
    } catch (error) {
      logger.error('Support history retrieval failed:', {
        clientId,
        startDate,
        endDate,
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(500).json({
        error: 'Internal Error',
        message: '支援体制履歴の取得に失敗しました'
      });
    }
  })
);

/**
 * グラフデータエクスポート（JSON形式）
 * GET /api/graph/export/json
 */
router.get('/export/json',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { 
      nodeTypes = [], 
      relationshipTypes = [], 
      includeProperties = true 
    } = req.query;

    try {
      let query = 'MATCH (n)';
      const parameters: { [key: string]: any } = {};

      // ノードタイプフィルター
      if (Array.isArray(nodeTypes) && nodeTypes.length > 0) {
        const nodeTypeConditions = nodeTypes.map((type, index) => {
          parameters[`nodeType${index}`] = type;
          return `$nodeType${index} IN labels(n)`;
        });
        query += ` WHERE (${nodeTypeConditions.join(' OR ')})`;
      }

      query += ' OPTIONAL MATCH (n)-[r]->(m)';

      // 関係性タイプフィルター
      if (Array.isArray(relationshipTypes) && relationshipTypes.length > 0) {
        const relTypeConditions = relationshipTypes.map(type => `type(r) = '${type}'`);
        query += ` WHERE (${relTypeConditions.join(' OR ')})`;
      }

      if (includeProperties === 'true') {
        query += ' RETURN n, r, m';
      } else {
        query += ' RETURN id(n) as nodeId, labels(n) as nodeLabels, id(r) as relId, type(r) as relType, id(m) as targetId';
      }

      const result = await neo4jService.executeQuery(query, parameters);
      
      const exportData = {
        metadata: {
          exportDate: new Date().toISOString(),
          exportedBy: req.user!.id,
          recordCount: result.records.length,
          filters: {
            nodeTypes: nodeTypes || [],
            relationshipTypes: relationshipTypes || [],
            includeProperties: includeProperties === 'true'
          }
        },
        data: result.records.map(record => {
          if (includeProperties === 'true') {
            return {
              node: record.get('n') ? {
                id: record.get('n').identity.toString(),
                labels: record.get('n').labels,
                properties: record.get('n').properties
              } : null,
              relationship: record.get('r') ? {
                id: record.get('r').identity.toString(),
                type: record.get('r').type,
                startNodeId: record.get('r').start.toString(),
                endNodeId: record.get('r').end.toString(),
                properties: record.get('r').properties
              } : null,
              targetNode: record.get('m') ? {
                id: record.get('m').identity.toString(),
                labels: record.get('m').labels,
                properties: record.get('m').properties
              } : null
            };
          } else {
            return {
              nodeId: record.get('nodeId')?.toString(),
              nodeLabels: record.get('nodeLabels'),
              relationshipId: record.get('relId')?.toString(),
              relationshipType: record.get('relType'),
              targetNodeId: record.get('targetId')?.toString()
            };
          }
        })
      };

      await auditLogger.log({
        userId: req.user!.id,
        action: 'GRAPH_EXPORT_JSON',
        resource: Resource.CLIENT,
        details: {
          nodeTypes: nodeTypes || [],
          relationshipTypes: relationshipTypes || [],
          includeProperties: includeProperties === 'true',
          recordCount: result.records.length
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="graph-export-${new Date().toISOString().split('T')[0]}.json"`);
      
      res.json(exportData);
    } catch (error) {
      logger.error('Graph JSON export failed:', {
        nodeTypes,
        relationshipTypes,
        includeProperties,
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(500).json({
        error: 'Internal Error',
        message: 'グラフデータのエクスポートに失敗しました'
      });
    }
  })
);

/**
 * グラフデータエクスポート（CSV形式）
 * GET /api/graph/export/csv
 */
router.get('/export/csv',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { 
      exportType = 'nodes', // 'nodes' or 'relationships'
      nodeTypes = [],
      relationshipTypes = []
    } = req.query;

    try {
      let query: string;
      let csvHeaders: string[];
      const parameters: { [key: string]: any } = {};

      if (exportType === 'nodes') {
        query = 'MATCH (n)';
        
        if (Array.isArray(nodeTypes) && nodeTypes.length > 0) {
          const nodeTypeConditions = nodeTypes.map((type, index) => {
            parameters[`nodeType${index}`] = type;
            return `$nodeType${index} IN labels(n)`;
          });
          query += ` WHERE (${nodeTypeConditions.join(' OR ')})`;
        }
        
        query += ' RETURN id(n) as id, labels(n) as labels, n.name as name, n.district as district, n.serviceType as serviceType, n.createdAt as createdAt';
        csvHeaders = ['ID', 'Labels', 'Name', 'District', 'ServiceType', 'CreatedAt'];
      } else {
        query = 'MATCH (n)-[r]->(m)';
        
        if (Array.isArray(relationshipTypes) && relationshipTypes.length > 0) {
          const relTypeConditions = relationshipTypes.map(type => `type(r) = '${type}'`);
          query += ` WHERE (${relTypeConditions.join(' OR ')})`;
        }
        
        query += ' RETURN id(r) as id, type(r) as type, id(n) as startNodeId, id(m) as endNodeId, r.since as since, r.updatedAt as updatedAt';
        csvHeaders = ['ID', 'Type', 'StartNodeId', 'EndNodeId', 'Since', 'UpdatedAt'];
      }

      const result = await neo4jService.executeQuery(query, parameters);
      
      // CSV形式に変換
      const csvRows = [csvHeaders.join(',')];
      
      result.records.forEach(record => {
        const row = csvHeaders.map(header => {
          const value = record.get(header.toLowerCase());
          if (value === null || value === undefined) return '';
          if (Array.isArray(value)) return `"${value.join(';')}"`;
          if (typeof value === 'string' && value.includes(',')) return `"${value}"`;
          return value.toString();
        });
        csvRows.push(row.join(','));
      });

      const csvContent = csvRows.join('\n');

      await auditLogger.log({
        userId: req.user!.id,
        action: 'GRAPH_EXPORT_CSV',
        resource: Resource.CLIENT,
        details: {
          exportType,
          nodeTypes: nodeTypes || [],
          relationshipTypes: relationshipTypes || [],
          recordCount: result.records.length
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="graph-${exportType}-${new Date().toISOString().split('T')[0]}.csv"`);
      
      // UTF-8 BOM for Excel compatibility
      res.write('\uFEFF');
      res.end(csvContent);
    } catch (error) {
      logger.error('Graph CSV export failed:', {
        exportType,
        nodeTypes,
        relationshipTypes,
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(500).json({
        error: 'Internal Error',
        message: 'CSVエクスポートに失敗しました'
      });
    }
  })
);

/**
 * グラフ統計情報取得
 * GET /api/graph/statistics
 */
router.get('/statistics',
  requirePermission(Resource.CLIENT, Action.READ),
  asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    try {
      const stats = await neo4jService.getDatabaseStats();

      await auditLogger.log({
        userId: req.user!.id,
        action: 'GRAPH_STATISTICS_VIEW',
        resource: Resource.CLIENT,
        details: {
          nodeCount: stats.nodeCount,
          relationshipCount: stats.relationshipCount
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.json({
        success: true,
        data: {
          overview: {
            totalNodes: stats.nodeCount,
            totalRelationships: stats.relationshipCount
          },
          nodeTypes: stats.labelCounts,
          relationshipTypes: stats.relationshipTypeCounts,
          generatedAt: new Date().toISOString()
        },
        message: 'グラフ統計情報を取得しました'
      });
    } catch (error) {
      logger.error('Graph statistics retrieval failed:', {
        error: error instanceof Error ? error.message : error
      });
      
      return res.status(500).json({
        error: 'Internal Error',
        message: 'グラフ統計情報の取得に失敗しました'
      });
    }
  })
);

export default router;