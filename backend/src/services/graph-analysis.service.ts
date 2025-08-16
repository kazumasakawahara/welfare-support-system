import { neo4jService } from './neo4j.service';
import { logger } from '../utils/logger';

export interface RelationshipSearchCriteria {
  nodeType: string;
  relationshipTypes?: string[];
  depth?: number;
  filters?: { [key: string]: any };
}

export interface GraphAnalysisResult {
  centralityScores?: { [nodeId: string]: number };
  clusters?: Array<{ nodes: string[]; relationships: string[] }>;
  pathAnalysis?: Array<{ path: string[]; length: number; weight?: number }>;
}

export interface ExportOptions {
  format: 'json' | 'csv';
  nodeTypes?: string[];
  relationshipTypes?: string[];
  includeProperties?: boolean;
}

class GraphAnalysisService {
  /**
   * 複雑な関係性検索を実行
   */
  async searchComplexRelationships(criteria: RelationshipSearchCriteria): Promise<any> {
    const { nodeType, relationshipTypes = [], depth = 2, filters = {} } = criteria;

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

    // APOC が利用できない場合の代替クエリ
    query = `
      MATCH path = (start)-[${relationshipFilter}*1..${depth}]-(connected)
      WHERE ${whereConditions.length > 0 ? whereConditions.join(' AND ') : 'true'}
      WITH start, connected, relationships(path) as rels, nodes(path) as pathNodes
      RETURN DISTINCT 
        collect(DISTINCT start) + collect(DISTINCT connected) + 
        reduce(allNodes = [], node in pathNodes | allNodes + [node]) as nodes,
        collect(DISTINCT rels) as relationships
      LIMIT 1000
    `;

    return await neo4jService.executeQuery(query, parameters);
  }

  /**
   * ネットワーク分析を実行
   */
  async analyzeNetwork(clientId: string): Promise<GraphAnalysisResult> {
    try {
      // 中心性分析
      const centralityQuery = `
        MATCH (c:Client {id: $clientId})
        MATCH (c)-[*1..3]-(connected)
        WITH connected, count(*) as connections
        RETURN connected.id as nodeId, connections as centralityScore
        ORDER BY centralityScore DESC
        LIMIT 20
      `;

      const centralityResult = await neo4jService.executeQuery(centralityQuery, { clientId });
      const centralityScores: { [nodeId: string]: number } = {};
      
      centralityResult.records.forEach(record => {
        const nodeId = record.get('nodeId');
        const score = record.get('centralityScore').toNumber();
        centralityScores[nodeId] = score;
      });

      return {
        centralityScores
      };
    } catch (error) {
      logger.error('Network analysis failed:', error);
      throw error;
    }
  }

  /**
   * 最短パス検索
   */
  async findShortestPaths(fromId: string, toId: string, maxDepth: number = 5): Promise<any[]> {
    const query = `
      MATCH (from {id: $fromId}), (to {id: $toId})
      MATCH path = shortestPath((from)-[*1..${maxDepth}]-(to))
      RETURN path, length(path) as pathLength
      ORDER BY pathLength
      LIMIT 10
    `;

    const result = await neo4jService.executeQuery(query, { fromId, toId });
    
    return result.records.map(record => ({
      path: record.get('path'),
      length: record.get('pathLength').toNumber()
    }));
  }

  /**
   * 支援体制の変更履歴を分析
   */
  async analyzeSupportHistory(clientId: string, timeRange?: { start: Date; end: Date }): Promise<any> {
    let query = `
      MATCH (c:Client {id: $clientId})
      OPTIONAL MATCH (c)-[r]-(n)
      WHERE r.updatedAt IS NOT NULL
    `;

    const parameters: { [key: string]: any } = { clientId };

    if (timeRange) {
      query += ` AND r.updatedAt >= $startDate AND r.updatedAt <= $endDate`;
      parameters.startDate = timeRange.start;
      parameters.endDate = timeRange.end;
    }

    query += `
      RETURN type(r) as relationshipType,
             labels(n) as nodeLabels,
             n.name as nodeName,
             r.since as since,
             r.updatedAt as updatedAt,
             r as relationship
      ORDER BY r.updatedAt DESC
    `;

    const result = await neo4jService.executeQuery(query, parameters);
    
    return result.records.map(record => ({
      relationshipType: record.get('relationshipType'),
      nodeLabels: record.get('nodeLabels'),
      nodeName: record.get('nodeName'),
      since: record.get('since'),
      updatedAt: record.get('updatedAt'),
      relationship: record.get('relationship').properties
    }));
  }

  /**
   * グラフデータをJSON形式でエクスポート
   */
  async exportToJson(options: ExportOptions): Promise<any> {
    const { nodeTypes = [], relationshipTypes = [], includeProperties = true } = options;

    let query = 'MATCH (n)';
    const parameters: { [key: string]: any } = {};

    // ノードタイプフィルター
    if (nodeTypes.length > 0) {
      const nodeTypeConditions = nodeTypes.map((type, index) => {
        parameters[`nodeType${index}`] = type;
        return `$nodeType${index} IN labels(n)`;
      });
      query += ` WHERE (${nodeTypeConditions.join(' OR ')})`;
    }

    query += ' OPTIONAL MATCH (n)-[r]->(m)';

    // 関係性タイプフィルター
    if (relationshipTypes.length > 0) {
      const relTypeConditions = relationshipTypes.map(type => `type(r) = '${type}'`);
      if (nodeTypes.length > 0) {
        query += ` AND (${relTypeConditions.join(' OR ')})`;
      } else {
        query += ` WHERE (${relTypeConditions.join(' OR ')})`;
      }
    }

    if (includeProperties) {
      query += ' RETURN n, r, m';
    } else {
      query += ' RETURN id(n) as nodeId, labels(n) as nodeLabels, id(r) as relId, type(r) as relType, id(m) as targetId';
    }

    const result = await neo4jService.executeQuery(query, parameters);
    
    return {
      metadata: {
        exportDate: new Date().toISOString(),
        recordCount: result.records.length,
        filters: { nodeTypes, relationshipTypes, includeProperties }
      },
      data: result.records.map(record => {
        if (includeProperties) {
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
  }

  /**
   * グラフデータをCSV形式でエクスポート
   */
  async exportToCsv(exportType: 'nodes' | 'relationships', options: ExportOptions): Promise<string> {
    const { nodeTypes = [], relationshipTypes = [] } = options;
    
    let query: string;
    let csvHeaders: string[];
    const parameters: { [key: string]: any } = {};

    if (exportType === 'nodes') {
      query = 'MATCH (n)';
      
      if (nodeTypes.length > 0) {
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
      
      if (relationshipTypes.length > 0) {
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

    return csvRows.join('\n');
  }

  /**
   * 支援ネットワークの密度を計算
   */
  async calculateNetworkDensity(clientId: string): Promise<number> {
    const query = `
      MATCH (c:Client {id: $clientId})
      MATCH (c)-[*1..2]-(connected)
      WITH collect(DISTINCT connected) as nodes
      UNWIND nodes as n1
      UNWIND nodes as n2
      WITH n1, n2 WHERE id(n1) < id(n2)
      OPTIONAL MATCH (n1)-[r]-(n2)
      WITH count(DISTINCT [n1, n2]) as possibleConnections, count(r) as actualConnections
      RETURN CASE 
        WHEN possibleConnections = 0 THEN 0.0 
        ELSE toFloat(actualConnections) / toFloat(possibleConnections) 
      END as density
    `;

    const result = await neo4jService.executeQuery(query, { clientId });
    return result.records[0]?.get('density') || 0;
  }

  /**
   * 支援者の負荷分析
   */
  async analyzeSupporterWorkload(): Promise<Array<{ supporterId: string; clientCount: number; workload: string }>> {
    const query = `
      MATCH (s:Supporter)-[:SUPPORTS]->(c:Client)
      WITH s, count(c) as clientCount
      RETURN s.id as supporterId, s.name as supporterName, clientCount,
             CASE 
               WHEN clientCount <= 5 THEN 'Low'
               WHEN clientCount <= 10 THEN 'Medium'
               ELSE 'High'
             END as workload
      ORDER BY clientCount DESC
    `;

    const result = await neo4jService.executeQuery(query);
    
    return result.records.map(record => ({
      supporterId: record.get('supporterId'),
      supporterName: record.get('supporterName'),
      clientCount: record.get('clientCount').toNumber(),
      workload: record.get('workload')
    }));
  }
}

export const graphAnalysisService = new GraphAnalysisService();
export default GraphAnalysisService;