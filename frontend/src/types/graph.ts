export interface SupportNetwork {
  nodes: GraphNode[];
  relationships: GraphRelationship[];
  metadata: NetworkMetadata;
}

export interface GraphNode {
  id: string;
  type: 'client' | 'supporter' | 'service' | 'facility' | 'government';
  properties: Record<string, any>;
  position?: { x: number; y: number };
  label?: string;
  color?: string;
}

export interface GraphRelationship {
  id: string;
  source: string;
  target: string;
  type: string;
  properties: Record<string, any>;
  label?: string;
  color?: string;
}

export interface NetworkMetadata {
  totalNodes: number;
  totalRelationships: number;
  lastUpdated: Date;
  centerNodeId: string;
}

export interface GraphResult {
  nodes: GraphNode[];
  relationships: GraphRelationship[];
  summary: {
    nodesCreated: number;
    relationshipsCreated: number;
    propertiesSet: number;
  };
}

export interface CypherQuery {
  query: string;
  parameters?: Record<string, any>;
}