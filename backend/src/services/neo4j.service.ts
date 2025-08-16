import neo4j, { Driver, Session, Result, Record } from 'neo4j-driver';
import { config } from '../config/database';
import { logger } from '../utils/logger';
import { GraphQueries } from '../utils/graph-queries';

export interface GraphNode {
  id: string;
  labels: string[];
  properties: { [key: string]: any };
}

export interface GraphRelationship {
  id: string;
  type: string;
  startNodeId: string;
  endNodeId: string;
  properties: { [key: string]: any };
}

export interface SupportNetwork {
  nodes: GraphNode[];
  relationships: GraphRelationship[];
  metadata: {
    totalNodes: number;
    totalRelationships: number;
    centerNodeId: string;
  };
}

export interface GraphQueryResult {
  records: Record[];
  summary: any;
}

class Neo4jService {
  private driver: Driver;
  public connected: boolean = false;

  constructor() {
    this.driver = neo4j.driver(
      config.neo4j.uri,
      neo4j.auth.basic(config.neo4j.user, config.neo4j.password),
      {
        disableLosslessIntegers: true,
        maxConnectionLifetime: config.neo4j.maxConnectionLifetime,
        maxConnectionPoolSize: config.neo4j.maxConnectionPoolSize,
        connectionAcquisitionTimeout: config.neo4j.connectionAcquisitionTimeout,
        connectionLivenessCheckTimeout: config.neo4j.connectionLivenessCheckTimeout,
        maxTransactionRetryTime: config.neo4j.maxTransactionRetryTime,
      }
    );
  }

  /**
   * Get a Neo4j session
   */
  getSession(): Session {
    return this.driver.session();
  }

  /**
   * Execute a Cypher query
   */
  async executeQuery(query: string, parameters: { [key: string]: any } = {}): Promise<GraphQueryResult> {
    const session = this.getSession();
    try {
      const result = await session.run(query, parameters);
      return {
        records: result.records,
        summary: result.summary
      };
    } finally {
      await session.close();
    }
  }

  /**
   * Get support network for a specific client
   */
  async getSupportNetwork(clientId: string): Promise<SupportNetwork> {
    const query = `
      MATCH (c:Client {id: $clientId})
      OPTIONAL MATCH (c)-[r1:USES_SERVICE]->(s:Service)
      OPTIONAL MATCH (c)<-[r2:SUPPORTS]-(sup:Supporter)
      OPTIONAL MATCH (c)<-[r3:MANAGES]-(g:Government)
      OPTIONAL MATCH (sup)-[r4:WORKS_AT]->(f:Facility)
      OPTIONAL MATCH (f)-[r5:PROVIDES_SERVICE]->(s)
      OPTIONAL MATCH (f)-[r6:COORDINATES_WITH]->(g)
      
      WITH c, 
           collect(DISTINCT s) as services,
           collect(DISTINCT sup) as supporters,
           collect(DISTINCT g) as governments,
           collect(DISTINCT f) as facilities,
           collect(DISTINCT r1) as serviceRels,
           collect(DISTINCT r2) as supportRels,
           collect(DISTINCT r3) as manageRels,
           collect(DISTINCT r4) as workRels,
           collect(DISTINCT r5) as provideRels,
           collect(DISTINCT r6) as coordRels
      
      RETURN c, services, supporters, governments, facilities,
             serviceRels, supportRels, manageRels, workRels, provideRels, coordRels
    `;

    const result = await this.executeQuery(query, { clientId });
    
    if (result.records.length === 0) {
      throw new Error(`Client with id ${clientId} not found`);
    }

    const record = result.records[0];
    const nodes: GraphNode[] = [];
    const relationships: GraphRelationship[] = [];

    // Process client node
    const client = record.get('c');
    nodes.push(this.convertNodeToGraphNode(client));

    // Process other nodes
    ['services', 'supporters', 'governments', 'facilities'].forEach(nodeType => {
      const nodeList = record.get(nodeType);
      nodeList.forEach((node: any) => {
        if (node) {
          nodes.push(this.convertNodeToGraphNode(node));
        }
      });
    });

    // Process relationships
    ['serviceRels', 'supportRels', 'manageRels', 'workRels', 'provideRels', 'coordRels'].forEach(relType => {
      const relList = record.get(relType);
      relList.forEach((rel: any) => {
        if (rel) {
          relationships.push(this.convertRelationshipToGraphRelationship(rel));
        }
      });
    });

    return {
      nodes,
      relationships,
      metadata: {
        totalNodes: nodes.length,
        totalRelationships: relationships.length,
        centerNodeId: clientId
      }
    };
  }

  /**
   * Search for clients by various criteria
   */
  async searchClients(searchCriteria: {
    name?: string;
    district?: string;
    handbookType?: string;
    supportLevel?: number;
  }): Promise<GraphNode[]> {
    let whereConditions: string[] = [];
    const parameters: { [key: string]: any } = {};

    if (searchCriteria.name) {
      whereConditions.push('c.name CONTAINS $name');
      parameters.name = searchCriteria.name;
    }

    if (searchCriteria.district) {
      whereConditions.push('c.district = $district');
      parameters.district = searchCriteria.district;
    }

    if (searchCriteria.handbookType) {
      whereConditions.push('c.handbookType = $handbookType');
      parameters.handbookType = searchCriteria.handbookType;
    }

    if (searchCriteria.supportLevel) {
      whereConditions.push('c.supportLevel = $supportLevel');
      parameters.supportLevel = searchCriteria.supportLevel;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
    
    const query = `
      MATCH (c:Client)
      ${whereClause}
      RETURN c
      ORDER BY c.name
      LIMIT 50
    `;

    const result = await this.executeQuery(query, parameters);
    return result.records.map(record => this.convertNodeToGraphNode(record.get('c')));
  }

  /**
   * Get facilities by district
   */
  async getFacilitiesByDistrict(district: string): Promise<GraphNode[]> {
    const query = `
      MATCH (f:Facility {district: $district})
      RETURN f
      ORDER BY f.facilityName
    `;

    const result = await this.executeQuery(query, { district });
    return result.records.map(record => this.convertNodeToGraphNode(record.get('f')));
  }

  /**
   * Get supporters by facility
   */
  async getSupportersByFacility(facilityId: string): Promise<GraphNode[]> {
    const query = `
      MATCH (s:Supporter)-[:WORKS_AT]->(f:Facility {id: $facilityId})
      RETURN s
      ORDER BY s.name
    `;

    const result = await this.executeQuery(query, { facilityId });
    return result.records.map(record => this.convertNodeToGraphNode(record.get('s')));
  }

  /**
   * Create or update a client node
   */
  async upsertClient(clientData: {
    id: string;
    clientCode: string;
    name: string;
    birthDate: string;
    gender: string;
    district: string;
    handbookType?: string;
    handbookGrade?: string;
    supportLevel?: number;
    address?: string;
    emergencyContact?: string;
  }): Promise<GraphNode> {
    const query = `
      MERGE (c:Client {id: $id})
      SET c.clientCode = $clientCode,
          c.name = $name,
          c.birthDate = date($birthDate),
          c.gender = $gender,
          c.district = $district,
          c.handbookType = $handbookType,
          c.handbookGrade = $handbookGrade,
          c.supportLevel = $supportLevel,
          c.address = $address,
          c.emergencyContact = $emergencyContact,
          c.updatedAt = datetime()
      RETURN c
    `;

    const result = await this.executeQuery(query, clientData);
    return this.convertNodeToGraphNode(result.records[0].get('c'));
  }

  /**
   * Create a support relationship
   */
  async createSupportRelationship(
    supporterId: string,
    clientId: string,
    relationshipData: {
      since: string;
      supportType: string;
      frequency?: string;
      notes?: string;
    }
  ): Promise<void> {
    const query = `
      MATCH (s:Supporter {id: $supporterId})
      MATCH (c:Client {id: $clientId})
      MERGE (s)-[r:SUPPORTS]->(c)
      SET r.since = date($since),
          r.supportType = $supportType,
          r.frequency = $frequency,
          r.notes = $notes,
          r.updatedAt = datetime()
    `;

    await this.executeQuery(query, {
      supporterId,
      clientId,
      ...relationshipData
    });
  }

  /**
   * Get relationship history for a client
   */
  async getClientRelationshipHistory(clientId: string): Promise<any[]> {
    const query = `
      MATCH (c:Client {id: $clientId})
      OPTIONAL MATCH (c)-[r]-(n)
      RETURN type(r) as relationshipType, 
             labels(n) as nodeLabels,
             n.name as nodeName,
             r.since as since,
             r.updatedAt as updatedAt
      ORDER BY r.since DESC
    `;

    const result = await this.executeQuery(query, { clientId });
    return result.records.map(record => ({
      relationshipType: record.get('relationshipType'),
      nodeLabels: record.get('nodeLabels'),
      nodeName: record.get('nodeName'),
      since: record.get('since'),
      updatedAt: record.get('updatedAt')
    }));
  }

  /**
   * Convert Neo4j node to GraphNode interface
   */
  private convertNodeToGraphNode(node: any): GraphNode {
    return {
      id: node.properties.id,
      labels: node.labels,
      properties: node.properties
    };
  }

  /**
   * Convert Neo4j relationship to GraphRelationship interface
   */
  private convertRelationshipToGraphRelationship(relationship: any): GraphRelationship {
    return {
      id: relationship.identity.toString(),
      type: relationship.type,
      startNodeId: relationship.start.toString(),
      endNodeId: relationship.end.toString(),
      properties: relationship.properties
    };
  }

  /**
   * Connect to Neo4j (initialize connection)
   */
  async connect(): Promise<void> {
    try {
      const session = this.getSession();
      await session.run('RETURN 1');
      await session.close();
      this.connected = true;
      logger.info('Neo4j connected successfully');
    } catch (error) {
      this.connected = false;
      logger.error('Failed to connect to Neo4j:', error);
      throw error;
    }
  }

  /**
   * Disconnect from Neo4j
   */
  async disconnect(): Promise<void> {
    try {
      await this.driver.close();
      this.connected = false;
      logger.info('Neo4j disconnected');
    } catch (error) {
      logger.error('Error disconnecting from Neo4j:', error);
      throw error;
    }
  }

  /**
   * Create indexes for better performance
   */
  async createIndexes(): Promise<void> {
    const session = this.getSession();
    try {
      const indexes = [
        'CREATE INDEX client_id_index IF NOT EXISTS FOR (c:Client) ON (c.id)',
        'CREATE INDEX client_code_index IF NOT EXISTS FOR (c:Client) ON (c.clientCode)',
        'CREATE INDEX supporter_id_index IF NOT EXISTS FOR (s:Supporter) ON (s.id)',
        'CREATE INDEX facility_id_index IF NOT EXISTS FOR (f:Facility) ON (f.id)',
        'CREATE INDEX service_id_index IF NOT EXISTS FOR (s:Service) ON (s.id)',
        'CREATE INDEX government_id_index IF NOT EXISTS FOR (g:Government) ON (g.id)',
      ];

      for (const indexQuery of indexes) {
        await session.run(indexQuery);
      }
      
      logger.info('Neo4j indexes created successfully');
    } catch (error) {
      logger.error('Failed to create Neo4j indexes:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Get health status of Neo4j
   */
  async getHealthStatus(): Promise<{
    isConnected: boolean;
    responseTime: number;
    version?: string;
    error?: string;
  }> {
    const startTime = Date.now();
    const session = this.getSession();
    
    try {
      const result = await session.run('CALL dbms.components() YIELD name, versions, edition');
      const responseTime = Date.now() - startTime;
      
      const versionInfo = result.records[0];
      const version = versionInfo ? versionInfo.get('versions')[0] : 'Unknown';
      
      return {
        isConnected: true,
        responseTime,
        version,
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        isConnected: false,
        responseTime,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    } finally {
      await session.close();
    }
  }

  /**
   * Get database statistics
   */
  async getDatabaseStats(): Promise<{
    nodeCount: number;
    relationshipCount: number;
    labelCounts: { [key: string]: number };
    relationshipTypeCounts: { [key: string]: number };
  }> {
    const session = this.getSession();
    try {
      // Get total node and relationship counts
      const countsResult = await session.run(`
        MATCH (n) 
        WITH count(n) as nodeCount
        MATCH ()-[r]->()
        RETURN nodeCount, count(r) as relationshipCount
      `);
      
      const counts = countsResult.records[0];
      const nodeCount = counts ? counts.get('nodeCount').toNumber() : 0;
      const relationshipCount = counts ? counts.get('relationshipCount').toNumber() : 0;

      // Get label counts
      const labelResult = await session.run(`
        CALL db.labels() YIELD label
        CALL apoc.cypher.run('MATCH (n:' + label + ') RETURN count(n) as count', {}) YIELD value
        RETURN label, value.count as count
      `);
      
      const labelCounts: { [key: string]: number } = {};
      labelResult.records.forEach(record => {
        const label = record.get('label');
        const count = record.get('count').toNumber();
        labelCounts[label] = count;
      });

      // Get relationship type counts
      const relTypeResult = await session.run(`
        CALL db.relationshipTypes() YIELD relationshipType
        CALL apoc.cypher.run('MATCH ()-[r:' + relationshipType + ']->() RETURN count(r) as count', {}) YIELD value
        RETURN relationshipType, value.count as count
      `);
      
      const relationshipTypeCounts: { [key: string]: number } = {};
      relTypeResult.records.forEach(record => {
        const relType = record.get('relationshipType');
        const count = record.get('count').toNumber();
        relationshipTypeCounts[relType] = count;
      });

      return {
        nodeCount,
        relationshipCount,
        labelCounts,
        relationshipTypeCounts,
      };
    } catch (error) {
      logger.error('Failed to get Neo4j database stats:', error);
      // Return basic stats if APOC is not available
      const basicResult = await session.run(`
        MATCH (n) 
        WITH count(n) as nodeCount
        MATCH ()-[r]->()
        RETURN nodeCount, count(r) as relationshipCount
      `);
      
      const counts = basicResult.records[0];
      return {
        nodeCount: counts ? counts.get('nodeCount').toNumber() : 0,
        relationshipCount: counts ? counts.get('relationshipCount').toNumber() : 0,
        labelCounts: {},
        relationshipTypeCounts: {},
      };
    } finally {
      await session.close();
    }
  }

  /**
   * Close the driver connection (alias for disconnect)
   */
  async close(): Promise<void> {
    await this.disconnect();
  }

  /**
   * Verify connectivity to Neo4j
   */
  async verifyConnectivity(): Promise<boolean> {
    const session = this.getSession();
    try {
      await session.run('RETURN 1');
      return true;
    } catch (error) {
      logger.error('Neo4j connectivity check failed:', error);
      return false;
    } finally {
      await session.close();
    }
  }

  // ===== QUERY HELPER METHODS =====

  /**
   * Execute a predefined query from GraphQueries
   */
  async executeGraphQuery(queryName: keyof typeof GraphQueries, parameters: { [key: string]: any } = {}): Promise<GraphQueryResult> {
    const query = GraphQueries[queryName];
    if (!query) {
      throw new Error(`Query ${queryName} not found in GraphQueries`);
    }
    return this.executeQuery(query, parameters);
  }

  /**
   * Execute query with automatic retry on transient failures
   */
  async executeQueryWithRetry(
    query: string, 
    parameters: { [key: string]: any } = {}, 
    maxRetries: number = 3
  ): Promise<GraphQueryResult> {
    let lastError: Error;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.executeQuery(query, parameters);
      } catch (error) {
        lastError = error as Error;
        
        // Check if it's a transient error worth retrying
        if (this.isTransientError(error) && attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          logger.warn(`Neo4j query failed (attempt ${attempt}/${maxRetries}), retrying in ${delay}ms:`, error);
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        
        throw error;
      }
    }
    
    throw lastError!;
  }

  /**
   * Execute multiple queries in a transaction
   */
  async executeTransaction(queries: Array<{ query: string; parameters?: { [key: string]: any } }>): Promise<GraphQueryResult[]> {
    const session = this.getSession();
    const transaction = session.beginTransaction();
    
    try {
      const results: GraphQueryResult[] = [];
      
      for (const { query, parameters = {} } of queries) {
        const result = await transaction.run(query, parameters);
        results.push({
          records: result.records,
          summary: result.summary
        });
      }
      
      await transaction.commit();
      return results;
    } catch (error) {
      await transaction.rollback();
      logger.error('Neo4j transaction failed:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  /**
   * Execute query with pagination
   */
  async executeQueryWithPagination(
    query: string,
    parameters: { [key: string]: any } = {},
    page: number = 1,
    pageSize: number = 20
  ): Promise<{
    records: Record[];
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    // First get total count
    const countQuery = query.replace(/RETURN.*$/i, 'RETURN count(*) as totalCount');
    const countResult = await this.executeQuery(countQuery, parameters);
    const totalCount = countResult.records[0]?.get('totalCount').toNumber() || 0;
    
    // Then get paginated results
    const skip = (page - 1) * pageSize;
    const paginatedQuery = `${query} SKIP ${skip} LIMIT ${pageSize}`;
    const result = await this.executeQuery(paginatedQuery, parameters);
    
    return {
      records: result.records,
      totalCount,
      page,
      pageSize,
      totalPages: Math.ceil(totalCount / pageSize)
    };
  }

  /**
   * Batch create or update nodes
   */
  async batchUpsertNodes(
    nodeLabel: string,
    nodes: Array<{ id: string; properties: { [key: string]: any } }>,
    batchSize: number = 100
  ): Promise<void> {
    const batches = this.chunkArray(nodes, batchSize);
    
    for (const batch of batches) {
      const query = `
        UNWIND $nodes as nodeData
        MERGE (n:${nodeLabel} {id: nodeData.id})
        SET n += nodeData.properties
        SET n.updatedAt = datetime()
      `;
      
      await this.executeQuery(query, { nodes: batch });
    }
    
    logger.info(`Batch upserted ${nodes.length} ${nodeLabel} nodes`);
  }

  /**
   * Batch create relationships
   */
  async batchCreateRelationships(
    relationships: Array<{
      fromId: string;
      toId: string;
      fromLabel: string;
      toLabel: string;
      relationshipType: string;
      properties?: { [key: string]: any };
    }>,
    batchSize: number = 100
  ): Promise<void> {
    const batches = this.chunkArray(relationships, batchSize);
    
    for (const batch of batches) {
      const query = `
        UNWIND $relationships as relData
        MATCH (from:${batch[0].fromLabel} {id: relData.fromId})
        MATCH (to:${batch[0].toLabel} {id: relData.toId})
        MERGE (from)-[r:${batch[0].relationshipType}]->(to)
        SET r += relData.properties
        SET r.updatedAt = datetime()
      `;
      
      await this.executeQuery(query, { relationships: batch });
    }
    
    logger.info(`Batch created ${relationships.length} relationships`);
  }

  /**
   * Clear all data (for testing purposes)
   */
  async clearAllData(): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('Cannot clear data in production environment');
    }
    
    const session = this.getSession();
    try {
      await session.run('MATCH (n) DETACH DELETE n');
      logger.warn('All Neo4j data cleared');
    } catch (error) {
      logger.error('Failed to clear Neo4j data:', error);
      throw error;
    } finally {
      await session.close();
    }
  }

  // ===== PRIVATE HELPER METHODS =====

  /**
   * Check if error is transient and worth retrying
   */
  private isTransientError(error: any): boolean {
    const transientErrorCodes = [
      'Neo.TransientError.General.DatabaseUnavailable',
      'Neo.TransientError.Network.CommunicationError',
      'Neo.TransientError.Transaction.DeadlockDetected',
    ];
    
    return transientErrorCodes.some(code => 
      error.code && error.code.includes(code)
    );
  }

  /**
   * Split array into chunks
   */
  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }
}

export const neo4jService = new Neo4jService();
export default Neo4jService;