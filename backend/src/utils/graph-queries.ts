/**
 * Common Cypher queries for the disability support system
 * 北九州市障害者支援システム 共通グラフクエリ
 */

export const GraphQueries = {
  // ===== CLIENT QUERIES =====
  
  /**
   * Get all clients with basic information
   */
  GET_ALL_CLIENTS: `
    MATCH (c:Client)
    RETURN c
    ORDER BY c.name
  `,

  /**
   * Get client with full support network
   */
  GET_CLIENT_SUPPORT_NETWORK: `
    MATCH (c:Client {id: $clientId})
    OPTIONAL MATCH (c)-[r1:USES_SERVICE]->(s:Service)
    OPTIONAL MATCH (c)<-[r2:SUPPORTS]-(sup:Supporter)
    OPTIONAL MATCH (c)<-[r3:MANAGES]-(g:Government)
    OPTIONAL MATCH (sup)-[r4:WORKS_AT]->(f:Facility)
    OPTIONAL MATCH (f)-[r5:PROVIDES_SERVICE]->(s)
    OPTIONAL MATCH (f)-[r6:COORDINATES_WITH]->(g)
    
    RETURN c, 
           collect(DISTINCT {node: s, relationship: r1}) as services,
           collect(DISTINCT {node: sup, relationship: r2}) as supporters,
           collect(DISTINCT {node: g, relationship: r3}) as governments,
           collect(DISTINCT {node: f, relationship: r4}) as facilities,
           collect(DISTINCT r5) as provideRels,
           collect(DISTINCT r6) as coordRels
  `,

  /**
   * Search clients by multiple criteria
   */
  SEARCH_CLIENTS: `
    MATCH (c:Client)
    WHERE ($name IS NULL OR c.name CONTAINS $name)
      AND ($district IS NULL OR c.district = $district)
      AND ($handbookType IS NULL OR c.handbookType = $handbookType)
      AND ($supportLevel IS NULL OR c.supportLevel = $supportLevel)
    RETURN c
    ORDER BY c.name
    LIMIT $limit
  `,

  // ===== FACILITY QUERIES =====

  /**
   * Get facilities by district with current capacity
   */
  GET_FACILITIES_BY_DISTRICT: `
    MATCH (f:Facility {district: $district})
    OPTIONAL MATCH (f)-[:PROVIDES_SERVICE]->(s:Service)
    RETURN f, collect(s) as services
    ORDER BY f.facilityName
  `,

  /**
   * Get facility utilization statistics
   */
  GET_FACILITY_UTILIZATION: `
    MATCH (f:Facility)
    RETURN f.district as district,
           f.facilityName as facilityName,
           f.capacity as capacity,
           f.currentUsers as currentUsers,
           round((f.currentUsers * 100.0 / f.capacity)) as utilizationRate
    ORDER BY utilizationRate DESC
  `,

  // ===== SUPPORTER QUERIES =====

  /**
   * Get supporters and their caseload
   */
  GET_SUPPORTER_CASELOAD: `
    MATCH (s:Supporter)
    OPTIONAL MATCH (s)-[:SUPPORTS]->(c:Client)
    RETURN s, count(c) as caseload
    ORDER BY caseload DESC
  `,

  /**
   * Get supporters by specialization
   */
  GET_SUPPORTERS_BY_SPECIALIZATION: `
    MATCH (s:Supporter {specialization: $specialization})
    OPTIONAL MATCH (s)-[:WORKS_AT]->(f:Facility)
    RETURN s, f
    ORDER BY s.name
  `,

  // ===== SERVICE QUERIES =====

  /**
   * Get service usage statistics
   */
  GET_SERVICE_USAGE_STATS: `
    MATCH (s:Service)
    OPTIONAL MATCH (c:Client)-[:USES_SERVICE]->(s)
    RETURN s.serviceName as serviceName,
           s.serviceCategory as category,
           count(c) as userCount
    ORDER BY userCount DESC
  `,

  /**
   * Get services available in a district
   */
  GET_SERVICES_BY_DISTRICT: `
    MATCH (f:Facility {district: $district})-[:PROVIDES_SERVICE]->(s:Service)
    RETURN DISTINCT s, collect(f) as facilities
    ORDER BY s.serviceName
  `,

  // ===== RELATIONSHIP QUERIES =====

  /**
   * Get relationship changes over time
   */
  GET_RELATIONSHIP_TIMELINE: `
    MATCH (c:Client {id: $clientId})-[r]-(n)
    WHERE r.since IS NOT NULL
    RETURN type(r) as relationshipType,
           labels(n) as nodeLabels,
           n.name as nodeName,
           r.since as startDate,
           r.updatedAt as lastUpdated
    ORDER BY r.since DESC
  `,

  /**
   * Find potential coordination opportunities
   */
  FIND_COORDINATION_OPPORTUNITIES: `
    MATCH (c:Client)-[:USES_SERVICE]->(s:Service)<-[:PROVIDES_SERVICE]-(f1:Facility)
    MATCH (c)-[:USES_SERVICE]->(s2:Service)<-[:PROVIDES_SERVICE]-(f2:Facility)
    WHERE f1 <> f2 AND NOT (f1)-[:COORDINATES_WITH]-(f2)
    RETURN c.name as clientName,
           f1.facilityName as facility1,
           f2.facilityName as facility2,
           s.serviceName as service1,
           s2.serviceName as service2
    ORDER BY clientName
  `,

  // ===== ANALYTICS QUERIES =====

  /**
   * Get district-wise statistics
   */
  GET_DISTRICT_STATISTICS: `
    MATCH (c:Client)
    WITH c.district as district, count(c) as clientCount
    OPTIONAL MATCH (f:Facility {district: district})
    WITH district, clientCount, count(f) as facilityCount
    OPTIONAL MATCH (s:Supporter)-[:WORKS_AT]->(f2:Facility {district: district})
    RETURN district,
           clientCount,
           facilityCount,
           count(s) as supporterCount
    ORDER BY clientCount DESC
  `,

  /**
   * Get support level distribution
   */
  GET_SUPPORT_LEVEL_DISTRIBUTION: `
    MATCH (c:Client)
    WHERE c.supportLevel IS NOT NULL
    RETURN c.supportLevel as supportLevel,
           count(c) as count
    ORDER BY supportLevel
  `,

  /**
   * Get handbook type distribution
   */
  GET_HANDBOOK_TYPE_DISTRIBUTION: `
    MATCH (c:Client)
    WHERE c.handbookType IS NOT NULL
    RETURN c.handbookType as handbookType,
           count(c) as count
    ORDER BY count DESC
  `,

  // ===== COMPLEX ANALYSIS QUERIES =====

  /**
   * Find clients with similar support needs
   */
  FIND_SIMILAR_CLIENTS: `
    MATCH (c1:Client {id: $clientId})
    MATCH (c2:Client)
    WHERE c1 <> c2 
      AND c1.handbookType = c2.handbookType
      AND abs(c1.supportLevel - c2.supportLevel) <= 1
    OPTIONAL MATCH (c1)-[:USES_SERVICE]->(s:Service)<-[:USES_SERVICE]-(c2)
    RETURN c2, count(s) as commonServices
    ORDER BY commonServices DESC, c2.name
    LIMIT 10
  `,

  /**
   * Identify support gaps
   */
  IDENTIFY_SUPPORT_GAPS: `
    MATCH (c:Client)
    WHERE c.supportLevel >= 4
    OPTIONAL MATCH (c)<-[:SUPPORTS]-(s:Supporter)
    WITH c, count(s) as supporterCount
    WHERE supporterCount < 2
    RETURN c.name as clientName,
           c.supportLevel as supportLevel,
           supporterCount,
           c.district as district
    ORDER BY c.supportLevel DESC, supporterCount ASC
  `,

  /**
   * Get facility coordination network
   */
  GET_COORDINATION_NETWORK: `
    MATCH (f1:Facility)-[r:COORDINATES_WITH]-(f2:Facility)
    RETURN f1, f2, r
    ORDER BY f1.facilityName, f2.facilityName
  `
};

export default GraphQueries;