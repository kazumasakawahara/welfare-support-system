// Neo4j Schema Definition for Disability Support System
// 北九州市障害者支援システム グラフスキーマ定義

// ===== CONSTRAINTS AND INDEXES =====

// Client constraints and indexes
CREATE CONSTRAINT client_id_unique IF NOT EXISTS FOR (c:Client) REQUIRE c.id IS UNIQUE;
CREATE CONSTRAINT client_code_unique IF NOT EXISTS FOR (c:Client) REQUIRE c.clientCode IS UNIQUE;
CREATE INDEX client_name_index IF NOT EXISTS FOR (c:Client) ON (c.name);
CREATE INDEX client_birth_date_index IF NOT EXISTS FOR (c:Client) ON (c.birthDate);

// Supporter constraints and indexes
CREATE CONSTRAINT supporter_id_unique IF NOT EXISTS FOR (s:Supporter) REQUIRE s.id IS UNIQUE;
CREATE CONSTRAINT supporter_code_unique IF NOT EXISTS FOR (s:Supporter) REQUIRE s.supporterCode IS UNIQUE;
CREATE INDEX supporter_name_index IF NOT EXISTS FOR (s:Supporter) ON (s.name);
CREATE INDEX supporter_role_index IF NOT EXISTS FOR (s:Supporter) ON (s.role);

// Service constraints and indexes
CREATE CONSTRAINT service_id_unique IF NOT EXISTS FOR (s:Service) REQUIRE s.id IS UNIQUE;
CREATE CONSTRAINT service_code_unique IF NOT EXISTS FOR (s:Service) REQUIRE s.serviceCode IS UNIQUE;
CREATE INDEX service_name_index IF NOT EXISTS FOR (s:Service) ON (s.serviceName);
CREATE INDEX service_type_index IF NOT EXISTS FOR (s:Service) ON (s.serviceType);

// Facility constraints and indexes
CREATE CONSTRAINT facility_id_unique IF NOT EXISTS FOR (f:Facility) REQUIRE f.id IS UNIQUE;
CREATE CONSTRAINT facility_code_unique IF NOT EXISTS FOR (f:Facility) REQUIRE f.facilityCode IS UNIQUE;
CREATE INDEX facility_name_index IF NOT EXISTS FOR (f:Facility) ON (f.facilityName);
CREATE INDEX facility_district_index IF NOT EXISTS FOR (f:Facility) ON (f.district);

// Government constraints and indexes
CREATE CONSTRAINT government_id_unique IF NOT EXISTS FOR (g:Government) REQUIRE g.id IS UNIQUE;
CREATE CONSTRAINT government_code_unique IF NOT EXISTS FOR (g:Government) REQUIRE g.governmentCode IS UNIQUE;
CREATE INDEX government_name_index IF NOT EXISTS FOR (g:Government) ON (g.organizationName);
CREATE INDEX government_type_index IF NOT EXISTS FOR (g:Government) ON (g.organizationType);

// ===== RELATIONSHIP INDEXES =====

// Support relationship indexes
CREATE INDEX supports_since_index IF NOT EXISTS FOR ()-[r:SUPPORTS]-() ON (r.since);
CREATE INDEX supports_type_index IF NOT EXISTS FOR ()-[r:SUPPORTS]-() ON (r.supportType);

// Service usage relationship indexes
CREATE INDEX uses_service_since_index IF NOT EXISTS FOR ()-[r:USES_SERVICE]-() ON (r.since);
CREATE INDEX uses_service_frequency_index IF NOT EXISTS FOR ()-[r:USES_SERVICE]-() ON (r.frequency);

// Management relationship indexes
CREATE INDEX manages_since_index IF NOT EXISTS FOR ()-[r:MANAGES]-() ON (r.since);
CREATE INDEX manages_type_index IF NOT EXISTS FOR ()-[r:MANAGES]-() ON (r.managementType);

// Coordination relationship indexes
CREATE INDEX coordinates_since_index IF NOT EXISTS FOR ()-[r:COORDINATES_WITH]-() ON (r.since);
CREATE INDEX coordinates_type_index IF NOT EXISTS FOR ()-[r:COORDINATES_WITH]-() ON (r.coordinationType);

// Works at relationship indexes
CREATE INDEX works_at_since_index IF NOT EXISTS FOR ()-[r:WORKS_AT]-() ON (r.since);
CREATE INDEX works_at_position_index IF NOT EXISTS FOR ()-[r:WORKS_AT]-() ON (r.position);