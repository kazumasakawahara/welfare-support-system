/**
 * React hook for performance monitoring
 * 北九州市障害者支援システム パフォーマンス監視フック
 */

import { useEffect, useRef, useCallback } from 'react';
import { performanceService } from '../services/performance.service';

export interface UsePerformanceMonitoringOptions {
  componentName: string;
  trackRenders?: boolean;
  trackEffects?: boolean;
  warnThreshold?: number; // milliseconds
}

export function usePerformanceMonitoring(options: UsePerformanceMonitoringOptions) {
  const {
    componentName,
    trackRenders = true,
    trackEffects = true,
    warnThreshold = 16 // 60fps = 16.67ms per frame
  } = options;

  const renderStartTime = useRef<number>(0);
  const renderCount = useRef<number>(0);
  const effectStartTime = useRef<number>(0);

  // Track component renders
  useEffect(() => {
    if (trackRenders) {
      renderStartTime.current = performance.now();
      renderCount.current++;
    }
  });

  useEffect(() => {
    if (trackRenders && renderStartTime.current > 0) {
      const renderTime = performance.now() - renderStartTime.current;
      performanceService.recordComponentRender(componentName, renderTime);
      
      if (renderTime > warnThreshold) {
        console.warn(
          `🐌 Slow render: ${componentName} took ${renderTime.toFixed(2)}ms (render #${renderCount.current})`
        );
      }
    }
  });

  // Measure effect performance
  const measureEffect = useCallback((effectName: string, fn: () => void | Promise<void>) => {
    if (!trackEffects) {
      if (typeof fn === 'function') {
        return fn();
      }
      return;
    }

    const startTime = performance.now();
    const result = fn();
    
    if (result instanceof Promise) {
      return result.finally(() => {
        const duration = performance.now() - startTime;
        if (duration > warnThreshold) {
          console.warn(
            `🐌 Slow effect: ${componentName}.${effectName} took ${duration.toFixed(2)}ms`
          );
        }
      });
    } else {
      const duration = performance.now() - startTime;
      if (duration > warnThreshold) {
        console.warn(
          `🐌 Slow effect: ${componentName}.${effectName} took ${duration.toFixed(2)}ms`
        );
      }
      return result;
    }
  }, [componentName, trackEffects, warnThreshold]);

  // Measure function performance
  const measureFunction = useCallback(<T>(functionName: string, fn: () => T): T => {
    const startTime = performance.now();
    const result = fn();
    const duration = performance.now() - startTime;
    
    if (duration > warnThreshold) {
      console.warn(
        `🐌 Slow function: ${componentName}.${functionName} took ${duration.toFixed(2)}ms`
      );
    }
    
    return result;
  }, [componentName, warnThreshold]);

  // Measure async function performance
  const measureAsyncFunction = useCallback(async <T>(functionName: string, fn: () => Promise<T>): Promise<T> => {
    const startTime = performance.now();
    const result = await fn();
    const duration = performance.now() - startTime;
    
    if (duration > warnThreshold) {
      console.warn(
        `🐌 Slow async function: ${componentName}.${functionName} took ${duration.toFixed(2)}ms`
      );
    }
    
    return result;
  }, [componentName, warnThreshold]);

  return {
    measureEffect,
    measureFunction,
    measureAsyncFunction,
    renderCount: renderCount.current
  };
}

/**
 * Hook for monitoring expensive computations
 */
export function useExpensiveComputation<T>(
  computationName: string,
  computation: () => T,
  dependencies: React.DependencyList,
  warnThreshold: number = 5 // 5ms threshold for computations
): T {
  const memoizedValue = useRef<T>();
  const lastDependencies = useRef<React.DependencyList>();

  // Check if dependencies have changed
  const dependenciesChanged = !lastDependencies.current || 
    dependencies.some((dep, index) => dep !== lastDependencies.current![index]);

  if (dependenciesChanged) {
    const startTime = performance.now();
    memoizedValue.current = computation();
    const duration = performance.now() - startTime;
    
    if (duration > warnThreshold) {
      console.warn(
        `🐌 Expensive computation: ${computationName} took ${duration.toFixed(2)}ms`
      );
    }
    
    lastDependencies.current = dependencies;
  }

  return memoizedValue.current!;
}

/**
 * Hook for monitoring API calls
 */
export function useApiPerformanceMonitoring() {
  const measureApiCall = useCallback(async <T>(
    apiName: string,
    apiCall: () => Promise<T>,
    warnThreshold: number = 1000 // 1 second threshold for API calls
  ): Promise<T> => {
    const startTime = performance.now();
    
    try {
      const result = await apiCall();
      const duration = performance.now() - startTime;
      
      if (duration > warnThreshold) {
        console.warn(
          `🐌 Slow API call: ${apiName} took ${duration.toFixed(2)}ms`
        );
      } else {
        console.log(
          `✅ API call: ${apiName} completed in ${duration.toFixed(2)}ms`
        );
      }
      
      return result;
    } catch (error) {
      const duration = performance.now() - startTime;
      console.error(
        `❌ API call failed: ${apiName} failed after ${duration.toFixed(2)}ms`,
        error
      );
      throw error;
    }
  }, []);

  return { measureApiCall };
}

/**
 * Hook for monitoring memory usage
 */
export function useMemoryMonitoring(componentName: string, interval: number = 10000) {
  useEffect(() => {
    if (typeof window === 'undefined' || !(performance as any).memory) {
      return;
    }

    const checkMemory = () => {
      const memory = (performance as any).memory;
      const usedMB = Math.round(memory.usedJSHeapSize / 1024 / 1024);
      const totalMB = Math.round(memory.totalJSHeapSize / 1024 / 1024);
      const limitMB = Math.round(memory.jsHeapSizeLimit / 1024 / 1024);
      
      // Warn if memory usage is high
      if (usedMB > 100) { // 100MB threshold
        console.warn(
          `🧠 High memory usage in ${componentName}: ${usedMB}MB used (${totalMB}MB total, ${limitMB}MB limit)`
        );
      }
    };

    const intervalId = setInterval(checkMemory, interval);
    
    return () => clearInterval(intervalId);
  }, [componentName, interval]);
}

/**
 * Hook for monitoring bundle size impact
 */
export function useBundleMonitoring() {
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const checkBundleSize = () => {
      const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
      let totalJSSize = 0;
      let totalCSSSize = 0;
      
      resources.forEach(resource => {
        if (resource.name.includes('.js')) {
          totalJSSize += resource.transferSize || 0;
        } else if (resource.name.includes('.css')) {
          totalCSSSize += resource.transferSize || 0;
        }
      });
      
      const totalJSMB = Math.round(totalJSSize / 1024 / 1024 * 100) / 100;
      const totalCSSMB = Math.round(totalCSSSize / 1024 / 1024 * 100) / 100;
      
      console.log(`📦 Bundle sizes - JS: ${totalJSMB}MB, CSS: ${totalCSSMB}MB`);
      
      // Warn if bundle is too large
      if (totalJSMB > 1) { // 1MB threshold
        console.warn(`📦 Large JS bundle detected: ${totalJSMB}MB`);
      }
    };

    // Check after initial load
    setTimeout(checkBundleSize, 2000);
  }, []);
}

export default usePerformanceMonitoring;