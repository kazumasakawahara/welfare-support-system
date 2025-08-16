// Service exports for the disability support system
export { databaseService } from './database.service';
export { neo4jService } from './neo4j.service';
export { redisService } from './redis.service';
export { serviceManager } from './service-manager';
export { clientService } from './client.service';

// Type exports
export type { DatabaseHealthStatus, DatabaseStats } from './database.service';
export type { 
  GraphNode, 
  GraphRelationship, 
  SupportNetwork, 
  GraphQueryResult 
} from './neo4j.service';
export type { SessionData, CacheOptions } from './redis.service';
export type { ServiceHealthStatus } from './service-manager';
export type { 
  CreateClientRequest, 
  UpdateClientRequest, 
  ClientSearchCriteria, 
  ClientWithDisability, 
  ClientSearchResult, 
  ExpiryAlert 
} from './client.service';