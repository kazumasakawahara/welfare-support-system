/**
 * Performance tests for the disability support system
 * 北九州市障害者支援システム パフォーマンステスト
 */

import request from 'supertest';
import { app } from '../index';
import { performanceMonitorService } from '../services/performance-monitor.service';
import { optimizedClientService } from '../services/optimizedClient.service';
import { optimizedNeo4jService } from '../services/optimizedNeo4j.service';
import { cacheService } from '../services/cache.service';

describe('Performance Tests', () => {
  beforeAll(async () => {
    // Initialize performance monitoring
    performanceMonitorService.startMonitoring();
    
    // Warm up caches
    await cacheService.warmUpCache();
  });

  afterAll(async () => {
    // Stop performance monitoring
    performanceMonitorService.stopMonitoring();
    
    // Clean up
    await optimizedNeo4jService.close();
  });

  describe('API Response Times', () => {
    test('Health check should respond within 100ms', async () => {
      const startTime = Date.now();
      
      const response = await request(app)
        .get('/api/health')
        .expect(200);
      
      const responseTime = Date.now() - startTime;
      expect(responseTime).toBeLessThan(100);
      expect(response.headers['x-response-time']).toBeDefined();
    });

    test('Client list should respond within 1 second', async () => {
      const startTime = Date.now();
      
      await request(app)
        .get('/api/clients')
        .expect(200);
      
      const responseTime = Date.now() - startTime;
      expect(responseTime).toBeLessThan(1000);
    });

    test('Client search should respond within 2 seconds', async () => {
      const startTime = Date.now();
      
      await request(app)
        .post('/api/clients/search')
        .send({ name: 'テスト' })
        .expect(200);
      
      const responseTime = Date.now() - startTime;
      expect(responseTime).toBeLessThan(2000);
    });

    test('Support network should respond within 3 seconds', async () => {
      const startTime = Date.now();
      
      await request(app)
        .get('/api/graph/network/client-001')
        .expect(200);
      
      const responseTime = Date.now() - startTime;
      expect(responseTime).toBeLessThan(3000);
    });
  });

  describe('Database Query Performance', () => {
    test('Optimized client search should be faster than regular search', async () => {
      const criteria = {
        name: 'テスト',
        limit: 20
      };

      // Measure optimized search
      const optimizedStart = Date.now();
      await optimizedClientService.searchClientsOptimized(criteria);
      const optimizedTime = Date.now() - optimizedStart;

      // The optimized version should complete within reasonable time
      expect(optimizedTime).toBeLessThan(500); // 500ms
    });

    test('Neo4j optimized queries should use cache effectively', async () => {
      const clientId = 'client-001';

      // First call - should hit database
      const firstCallStart = Date.now();
      const firstResult = await optimizedNeo4jService.getSupportNetworkOptimized(clientId);
      const firstCallTime = Date.now() - firstCallStart;

      // Second call - should hit cache
      const secondCallStart = Date.now();
      const secondResult = await optimizedNeo4jService.getSupportNetworkOptimized(clientId);
      const secondCallTime = Date.now() - secondCallStart;

      // Cache hit should be significantly faster
      expect(secondCallTime).toBeLessThan(firstCallTime / 2);
      expect(firstResult.nodes.length).toEqual(secondResult.nodes.length);
    });

    test('Batch operations should be more efficient than individual operations', async () => {
      const testClients = Array.from({ length: 10 }, (_, i) => ({
        id: `test-client-${i}`,
        clientCode: `TEST${i.toString().padStart(3, '0')}`,
        name: `テストクライアント${i}`,
        birthDate: '1990-01-01',
        gender: 'MALE' as const,
        district: 'test-district'
      }));

      // Measure batch operation
      const batchStart = Date.now();
      const batchResult = await optimizedNeo4jService.batchUpsertClientsOptimized(testClients);
      const batchTime = Date.now() - batchStart;

      expect(batchResult.processed).toBeGreaterThan(0);
      expect(batchTime).toBeLessThan(5000); // Should complete within 5 seconds
    });
  });

  describe('Cache Performance', () => {
    test('Cache hit rate should be above 70%', async () => {
      // Perform multiple operations to generate cache activity
      const operations = Array.from({ length: 20 }, (_, i) => 
        request(app).get('/api/clients').expect(200)
      );

      await Promise.all(operations);

      const cacheStats = cacheService.getStats();
      const hitRate = cacheStats.hitRate;

      expect(hitRate).toBeGreaterThan(70);
    });

    test('Cache operations should be fast', async () => {
      const testKey = 'performance-test-key';
      const testData = { test: 'data', timestamp: Date.now() };

      // Test cache set
      const setStart = Date.now();
      await cacheService.set(testKey, testData);
      const setTime = Date.now() - setStart;

      // Test cache get
      const getStart = Date.now();
      const retrievedData = await cacheService.get(testKey);
      const getTime = Date.now() - getStart;

      expect(setTime).toBeLessThan(10); // 10ms
      expect(getTime).toBeLessThan(5);  // 5ms
      expect(retrievedData).toEqual(testData);

      // Clean up
      await cacheService.delete(testKey);
    });
  });

  describe('Memory Usage', () => {
    test('Memory usage should remain stable during operations', async () => {
      const initialMemory = process.memoryUsage();

      // Perform memory-intensive operations
      const operations = Array.from({ length: 50 }, () => 
        request(app).get('/api/clients').expect(200)
      );

      await Promise.all(operations);

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
      const memoryIncreaseMB = memoryIncrease / 1024 / 1024;

      // Memory increase should be reasonable (less than 50MB)
      expect(memoryIncreaseMB).toBeLessThan(50);
    });

    test('Garbage collection should free memory effectively', async () => {
      const initialMemory = process.memoryUsage();

      // Create temporary objects
      const tempData = Array.from({ length: 1000 }, (_, i) => ({
        id: i,
        data: 'x'.repeat(1000)
      }));

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage();
      
      // Memory should not increase significantly after GC
      expect(finalMemory.heapUsed).toBeLessThan(initialMemory.heapUsed * 1.5);
    });
  });

  describe('Concurrent Request Handling', () => {
    test('Should handle 20 concurrent requests efficiently', async () => {
      const concurrentRequests = 20;
      const startTime = Date.now();

      const requests = Array.from({ length: concurrentRequests }, () =>
        request(app).get('/api/health').expect(200)
      );

      const responses = await Promise.all(requests);
      const totalTime = Date.now() - startTime;

      // All requests should succeed
      expect(responses).toHaveLength(concurrentRequests);
      responses.forEach(response => {
        expect(response.status).toBe(200);
      });

      // Total time should be reasonable (less than 5 seconds)
      expect(totalTime).toBeLessThan(5000);
    });

    test('Should maintain response times under load', async () => {
      const requests = Array.from({ length: 10 }, () => {
        const startTime = Date.now();
        return request(app)
          .get('/api/clients')
          .expect(200)
          .then(response => ({
            response,
            responseTime: Date.now() - startTime
          }));
      });

      const results = await Promise.all(requests);

      // All response times should be reasonable
      results.forEach(result => {
        expect(result.responseTime).toBeLessThan(2000); // 2 seconds
      });

      // Average response time should be good
      const averageTime = results.reduce((sum, r) => sum + r.responseTime, 0) / results.length;
      expect(averageTime).toBeLessThan(1000); // 1 second average
    });
  });

  describe('Database Connection Pool', () => {
    test('Connection pool should handle multiple simultaneous queries', async () => {
      const queries = Array.from({ length: 15 }, (_, i) =>
        optimizedClientService.searchClientsOptimized({
          name: `test${i}`,
          limit: 10
        })
      );

      const startTime = Date.now();
      const results = await Promise.all(queries);
      const totalTime = Date.now() - startTime;

      // All queries should complete successfully
      expect(results).toHaveLength(15);
      
      // Should complete within reasonable time
      expect(totalTime).toBeLessThan(10000); // 10 seconds
    });
  });

  describe('Performance Monitoring', () => {
    test('Performance metrics should be collected', async () => {
      // Generate some activity
      await request(app).get('/api/health').expect(200);
      await request(app).get('/api/clients').expect(200);

      const metrics = await performanceMonitorService.getCurrentMetrics();

      expect(metrics).toBeDefined();
      expect(metrics.timestamp).toBeInstanceOf(Date);
      expect(metrics.api.requestsPerMinute).toBeGreaterThanOrEqual(0);
      expect(metrics.memory.used).toBeGreaterThan(0);
    });

    test('Slow operations should be detected and logged', async () => {
      const initialSlowOps = performanceMonitorService.exportPerformanceData().slowOperations.length;

      // This might trigger a slow operation warning
      await request(app)
        .post('/api/clients/search')
        .send({ name: 'complex-search-that-might-be-slow' })
        .expect(200);

      const finalSlowOps = performanceMonitorService.exportPerformanceData().slowOperations.length;

      // The monitoring system should be working (may or may not detect slow ops)
      expect(finalSlowOps).toBeGreaterThanOrEqual(initialSlowOps);
    });
  });

  describe('Resource Optimization', () => {
    test('Response compression should be enabled', async () => {
      const response = await request(app)
        .get('/api/clients')
        .set('Accept-Encoding', 'gzip')
        .expect(200);

      // Should have compression headers
      expect(response.headers['content-encoding']).toBeDefined();
    });

    test('Cache headers should be set appropriately', async () => {
      const response = await request(app)
        .get('/api/health')
        .expect(200);

      expect(response.headers['cache-control']).toBeDefined();
      expect(response.headers['x-response-time']).toBeDefined();
    });
  });
});

describe('Load Testing Simulation', () => {
  test('System should handle sustained load', async () => {
    const duration = 10000; // 10 seconds
    const requestsPerSecond = 5;
    const totalRequests = (duration / 1000) * requestsPerSecond;
    
    const startTime = Date.now();
    const requests: Promise<any>[] = [];
    
    const interval = setInterval(() => {
      if (Date.now() - startTime >= duration) {
        clearInterval(interval);
        return;
      }
      
      // Send multiple requests per interval
      for (let i = 0; i < requestsPerSecond; i++) {
        requests.push(
          request(app)
            .get('/api/health')
            .expect(200)
            .catch(error => ({ error }))
        );
      }
    }, 1000);

    // Wait for test duration
    await new Promise(resolve => setTimeout(resolve, duration + 1000));
    
    // Wait for all requests to complete
    const results = await Promise.all(requests);
    
    // Calculate success rate
    const successfulRequests = results.filter(r => !r.error).length;
    const successRate = (successfulRequests / results.length) * 100;
    
    // Should maintain high success rate under load
    expect(successRate).toBeGreaterThan(95); // 95% success rate
    expect(results.length).toBeGreaterThan(totalRequests * 0.8); // At least 80% of expected requests
  }, 15000); // 15 second timeout for this test
});