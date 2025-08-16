/**
 * Load testing script for performance optimization
 * 北九州市障害者支援システム 負荷テストスクリプト
 */

import axios, { AxiosResponse } from 'axios';
import { performance } from 'perf_hooks';
import { logger } from '../utils/logger';

interface LoadTestConfig {
  baseUrl: string;
  concurrentUsers: number;
  testDuration: number; // in seconds
  rampUpTime: number; // in seconds
  endpoints: Array<{
    path: string;
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    weight: number; // probability weight
    payload?: any;
    headers?: Record<string, string>;
  }>;
}

interface LoadTestResult {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  requestsPerSecond: number;
  errorRate: number;
  responseTimePercentiles: {
    p50: number;
    p90: number;
    p95: number;
    p99: number;
  };
  errorsByType: Record<string, number>;
  endpointStats: Record<string, {
    requests: number;
    averageTime: number;
    errors: number;
  }>;
}

class LoadTester {
  private config: LoadTestConfig;
  private results: Array<{
    timestamp: number;
    endpoint: string;
    method: string;
    responseTime: number;
    statusCode: number;
    error?: string;
  }> = [];
  private isRunning = false;
  private startTime = 0;

  constructor(config: LoadTestConfig) {
    this.config = config;
  }

  /**
   * Run load test
   */
  async runLoadTest(): Promise<LoadTestResult> {
    logger.info('Starting load test', {
      baseUrl: this.config.baseUrl,
      concurrentUsers: this.config.concurrentUsers,
      testDuration: this.config.testDuration,
      endpoints: this.config.endpoints.length
    });

    this.isRunning = true;
    this.startTime = performance.now();
    this.results = [];

    // Create user sessions
    const userPromises: Promise<void>[] = [];
    const usersPerSecond = this.config.concurrentUsers / this.config.rampUpTime;

    for (let i = 0; i < this.config.concurrentUsers; i++) {
      const delay = (i / usersPerSecond) * 1000; // Ramp up delay
      userPromises.push(this.simulateUser(delay));
    }

    // Wait for test duration
    await new Promise(resolve => setTimeout(resolve, this.config.testDuration * 1000));
    this.isRunning = false;

    // Wait for all users to finish
    await Promise.all(userPromises);

    const result = this.calculateResults();
    
    logger.info('Load test completed', {
      totalRequests: result.totalRequests,
      successfulRequests: result.successfulRequests,
      averageResponseTime: result.averageResponseTime,
      requestsPerSecond: result.requestsPerSecond,
      errorRate: result.errorRate
    });

    return result;
  }

  /**
   * Simulate a single user session
   */
  private async simulateUser(initialDelay: number): Promise<void> {
    // Wait for ramp-up delay
    await new Promise(resolve => setTimeout(resolve, initialDelay));

    while (this.isRunning) {
      try {
        const endpoint = this.selectRandomEndpoint();
        await this.makeRequest(endpoint);
        
        // Random think time between requests (100-1000ms)
        const thinkTime = Math.random() * 900 + 100;
        await new Promise(resolve => setTimeout(resolve, thinkTime));
      } catch (error) {
        // Continue even if individual requests fail
        logger.debug('User simulation error', { error });
      }
    }
  }

  /**
   * Select random endpoint based on weights
   */
  private selectRandomEndpoint(): LoadTestConfig['endpoints'][0] {
    const totalWeight = this.config.endpoints.reduce((sum, ep) => sum + ep.weight, 0);
    let random = Math.random() * totalWeight;

    for (const endpoint of this.config.endpoints) {
      random -= endpoint.weight;
      if (random <= 0) {
        return endpoint;
      }
    }

    return this.config.endpoints[0]; // Fallback
  }

  /**
   * Make HTTP request and record metrics
   */
  private async makeRequest(endpoint: LoadTestConfig['endpoints'][0]): Promise<void> {
    const startTime = performance.now();
    const url = `${this.config.baseUrl}${endpoint.path}`;

    try {
      const response: AxiosResponse = await axios({
        method: endpoint.method,
        url,
        data: endpoint.payload,
        headers: endpoint.headers,
        timeout: 30000, // 30 second timeout
        validateStatus: () => true // Don't throw on HTTP errors
      });

      const responseTime = performance.now() - startTime;

      this.results.push({
        timestamp: Date.now(),
        endpoint: endpoint.path,
        method: endpoint.method,
        responseTime,
        statusCode: response.status
      });

    } catch (error) {
      const responseTime = performance.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      this.results.push({
        timestamp: Date.now(),
        endpoint: endpoint.path,
        method: endpoint.method,
        responseTime,
        statusCode: 0,
        error: errorMessage
      });
    }
  }

  /**
   * Calculate test results
   */
  private calculateResults(): LoadTestResult {
    const totalRequests = this.results.length;
    const successfulRequests = this.results.filter(r => r.statusCode >= 200 && r.statusCode < 400).length;
    const failedRequests = totalRequests - successfulRequests;

    const responseTimes = this.results.map(r => r.responseTime);
    const averageResponseTime = responseTimes.reduce((sum, time) => sum + time, 0) / totalRequests;
    const minResponseTime = Math.min(...responseTimes);
    const maxResponseTime = Math.max(...responseTimes);

    const testDurationMs = performance.now() - this.startTime;
    const requestsPerSecond = (totalRequests / testDurationMs) * 1000;
    const errorRate = (failedRequests / totalRequests) * 100;

    // Calculate percentiles
    const sortedTimes = responseTimes.sort((a, b) => a - b);
    const responseTimePercentiles = {
      p50: this.getPercentile(sortedTimes, 50),
      p90: this.getPercentile(sortedTimes, 90),
      p95: this.getPercentile(sortedTimes, 95),
      p99: this.getPercentile(sortedTimes, 99)
    };

    // Group errors by type
    const errorsByType: Record<string, number> = {};
    this.results.forEach(result => {
      if (result.error) {
        errorsByType[result.error] = (errorsByType[result.error] || 0) + 1;
      } else if (result.statusCode >= 400) {
        const errorType = `HTTP ${result.statusCode}`;
        errorsByType[errorType] = (errorsByType[errorType] || 0) + 1;
      }
    });

    // Calculate endpoint statistics
    const endpointStats: Record<string, { requests: number; averageTime: number; errors: number }> = {};
    this.results.forEach(result => {
      const key = `${result.method} ${result.endpoint}`;
      if (!endpointStats[key]) {
        endpointStats[key] = { requests: 0, averageTime: 0, errors: 0 };
      }
      
      endpointStats[key].requests++;
      endpointStats[key].averageTime += result.responseTime;
      
      if (result.statusCode >= 400 || result.error) {
        endpointStats[key].errors++;
      }
    });

    // Calculate average times
    Object.keys(endpointStats).forEach(key => {
      endpointStats[key].averageTime /= endpointStats[key].requests;
    });

    return {
      totalRequests,
      successfulRequests,
      failedRequests,
      averageResponseTime,
      minResponseTime,
      maxResponseTime,
      requestsPerSecond,
      errorRate,
      responseTimePercentiles,
      errorsByType,
      endpointStats
    };
  }

  /**
   * Calculate percentile value
   */
  private getPercentile(sortedArray: number[], percentile: number): number {
    const index = Math.ceil((percentile / 100) * sortedArray.length) - 1;
    return sortedArray[Math.max(0, index)] || 0;
  }
}

/**
 * Predefined load test configurations
 */
export const loadTestConfigs = {
  // Light load test for development
  light: {
    baseUrl: 'http://localhost:3001',
    concurrentUsers: 5,
    testDuration: 60, // 1 minute
    rampUpTime: 10, // 10 seconds
    endpoints: [
      { path: '/api/health', method: 'GET' as const, weight: 1 },
      { path: '/api/clients', method: 'GET' as const, weight: 3 },
      { path: '/api/analytics/dashboard', method: 'GET' as const, weight: 2 }
    ]
  },

  // Medium load test
  medium: {
    baseUrl: 'http://localhost:3001',
    concurrentUsers: 20,
    testDuration: 300, // 5 minutes
    rampUpTime: 30, // 30 seconds
    endpoints: [
      { path: '/api/health', method: 'GET' as const, weight: 1 },
      { path: '/api/clients', method: 'GET' as const, weight: 5 },
      { path: '/api/clients/search', method: 'POST' as const, weight: 3, payload: { name: 'テスト' } },
      { path: '/api/support-records', method: 'GET' as const, weight: 4 },
      { path: '/api/graph/network/client-001', method: 'GET' as const, weight: 2 },
      { path: '/api/analytics/dashboard', method: 'GET' as const, weight: 3 }
    ]
  },

  // Heavy load test for production readiness
  heavy: {
    baseUrl: 'http://localhost:3001',
    concurrentUsers: 100,
    testDuration: 600, // 10 minutes
    rampUpTime: 60, // 1 minute
    endpoints: [
      { path: '/api/health', method: 'GET' as const, weight: 1 },
      { path: '/api/clients', method: 'GET' as const, weight: 8 },
      { path: '/api/clients/search', method: 'POST' as const, weight: 5, payload: { name: 'テスト' } },
      { path: '/api/support-records', method: 'GET' as const, weight: 6 },
      { path: '/api/graph/network/client-001', method: 'GET' as const, weight: 3 },
      { path: '/api/analytics/dashboard', method: 'GET' as const, weight: 4 },
      { path: '/api/reports/client-summary', method: 'GET' as const, weight: 2 }
    ]
  }
};

/**
 * Run load test with specified configuration
 */
export async function runLoadTest(configName: keyof typeof loadTestConfigs): Promise<LoadTestResult> {
  const config = loadTestConfigs[configName];
  if (!config) {
    throw new Error(`Unknown load test configuration: ${configName}`);
  }

  const loadTester = new LoadTester(config);
  return await loadTester.runLoadTest();
}

/**
 * CLI interface for running load tests
 */
if (require.main === module) {
  const configName = process.argv[2] as keyof typeof loadTestConfigs || 'light';
  
  runLoadTest(configName)
    .then(result => {
      console.log('\n=== Load Test Results ===');
      console.log(`Total Requests: ${result.totalRequests}`);
      console.log(`Successful Requests: ${result.successfulRequests}`);
      console.log(`Failed Requests: ${result.failedRequests}`);
      console.log(`Average Response Time: ${result.averageResponseTime.toFixed(2)}ms`);
      console.log(`Requests per Second: ${result.requestsPerSecond.toFixed(2)}`);
      console.log(`Error Rate: ${result.errorRate.toFixed(2)}%`);
      console.log('\nResponse Time Percentiles:');
      console.log(`  50th: ${result.responseTimePercentiles.p50.toFixed(2)}ms`);
      console.log(`  90th: ${result.responseTimePercentiles.p90.toFixed(2)}ms`);
      console.log(`  95th: ${result.responseTimePercentiles.p95.toFixed(2)}ms`);
      console.log(`  99th: ${result.responseTimePercentiles.p99.toFixed(2)}ms`);
      
      if (Object.keys(result.errorsByType).length > 0) {
        console.log('\nErrors by Type:');
        Object.entries(result.errorsByType).forEach(([type, count]) => {
          console.log(`  ${type}: ${count}`);
        });
      }

      console.log('\nEndpoint Statistics:');
      Object.entries(result.endpointStats).forEach(([endpoint, stats]) => {
        console.log(`  ${endpoint}:`);
        console.log(`    Requests: ${stats.requests}`);
        console.log(`    Avg Time: ${stats.averageTime.toFixed(2)}ms`);
        console.log(`    Errors: ${stats.errors}`);
      });
    })
    .catch(error => {
      console.error('Load test failed:', error);
      process.exit(1);
    });
}

export default LoadTester;