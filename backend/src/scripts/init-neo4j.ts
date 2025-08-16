import { readFileSync } from 'fs';
import { join } from 'path';
import { neo4jService } from '../services/neo4j.service';

async function initializeNeo4j() {
  console.log('🚀 Initializing Neo4j database...');

  try {
    // Check connectivity
    const isConnected = await neo4jService.verifyConnectivity();
    if (!isConnected) {
      throw new Error('Cannot connect to Neo4j database');
    }
    console.log('✅ Neo4j connection verified');

    // Read and execute schema file
    const schemaPath = join(__dirname, '../../../database/neo4j-init/001-schema.cypher');
    const schemaContent = readFileSync(schemaPath, 'utf-8');
    
    // Split by semicolon and execute each statement
    const schemaStatements = schemaContent
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('//'));

    console.log('📋 Creating schema constraints and indexes...');
    for (const statement of schemaStatements) {
      try {
        await neo4jService.executeQuery(statement);
        console.log(`✅ Executed: ${statement.substring(0, 50)}...`);
      } catch (error) {
        console.warn(`⚠️  Warning executing statement: ${error}`);
      }
    }

    // Read and execute sample data file
    const dataPath = join(__dirname, '../../../database/neo4j-init/002-sample-data.cypher');
    const dataContent = readFileSync(dataPath, 'utf-8');
    
    // Split by semicolon and execute each statement
    const dataStatements = dataContent
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('//'));

    console.log('📊 Loading sample data...');
    for (const statement of dataStatements) {
      try {
        await neo4jService.executeQuery(statement);
        console.log(`✅ Executed data statement`);
      } catch (error) {
        console.warn(`⚠️  Warning executing data statement: ${error}`);
      }
    }

    // Verify data was loaded
    const result = await neo4jService.executeQuery(`
      MATCH (n)
      RETURN labels(n) as nodeType, count(n) as count
      ORDER BY nodeType
    `);

    console.log('📈 Database statistics:');
    result.records.forEach(record => {
      const nodeType = record.get('nodeType');
      const count = record.get('count');
      console.log(`  ${nodeType}: ${count} nodes`);
    });

    console.log('🎉 Neo4j initialization completed successfully!');

  } catch (error) {
    console.error('❌ Error initializing Neo4j:', error);
    process.exit(1);
  } finally {
    await neo4jService.close();
  }
}

// Run if called directly
if (require.main === module) {
  initializeNeo4j();
}

export { initializeNeo4j };