import './setup';
import { PrismaClient, UserRole, Gender, HandbookType, RecordType } from '@prisma/client';
import { neo4jService } from '../services/neo4j.service';
import { redisService } from '../services/redis.service';

const prisma = new PrismaClient();

describe('Database Integration Tests', () => {
  beforeAll(async () => {
    // Clean up test databases
    await prisma.auditLog.deleteMany();
    await prisma.attachment.deleteMany();
    await prisma.supportRecord.deleteMany();
    await prisma.disabilityInfo.deleteMany();
    await prisma.client.deleteMany();
    await prisma.user.deleteMany();
    
    // Clean up Neo4j test data
    await neo4jService.executeQuery('MATCH (n) WHERE n.testData = true DETACH DELETE n', {});
    
    // Clean up Redis test data
    await redisService.flushTestData();
  });

  afterAll(async () => {
    // Clean up after tests
    await prisma.auditLog.deleteMany();
    await prisma.attachment.deleteMany();
    await prisma.supportRecord.deleteMany();
    await prisma.disabilityInfo.deleteMany();
    await prisma.client.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
    
    await neo4jService.executeQuery('MATCH (n) WHERE n.testData = true DETACH DELETE n', {});
    await neo4jService.close();
    
    await redisService.flushTestData();
    a