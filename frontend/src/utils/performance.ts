/**
 * Frontend performance monitoring utilities
 * 北九州市障害者支援システム フロントエンドパフォーマンス監視
 */

export interface PerformanceMetrics {
  pageLoadTime: number;
  domContentLoadedTime: number;
  firstContentfulPaint: number;
  largestContentfulPaint: number;
  cumulativeLayoutShift: number;
  firstInputDelay: number;
  timeToInteractive: number;
}

export interface ComponentPerformanceMetrics {
  componentName: string;
  renderTime: number;
  mountTime: number;
  updateCount: number;
  lastUpdateTime: number;
}

export interface BundleMetrics {
  totalBundleSize: number;
  chunkSizes: Record<string, number>;
  loadedChunks: string[];
  lazyLoadedComponents: string[];
}

class PerformanceMonitor {
  private componentMetrics: Map<string, ComponentPerformanceMetrics> = new Map();
  private observer: PerformanceObserver | null = null;
  private vitals: Partial<PerformanceMetrics> = {};

  constructor() {
    this.initializePerformanceObserver();
    this.measurePageLoad();
  }

  /**
   * Initialize performance observer for Web Vitals
   */
  private initializePerformanceObserver(): void {
    if (typeof window === 'undefined' || !('PerformanceObserver' in window)) {
      return;
    }

    try {
      // Observe paint metrics
      this.observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          switch (entry.entryType) {
            case 'paint':
              if (entry.name === 'first-contentful-paint') {
                this.vitals.firstContentfulPaint = entry.startTime;
              }
              break;
            case 'largest-contentful-paint':
              this.vitals.largestContentfulPaint = entry.startTime;
              break;
            case 'layout-shift':
              if (!(entry as any).hadRecentInput) {
                this.vitals.cumulativeLayoutShift = 
                  (this.vitals.cumulativeLayoutShift || 0) + (entry as any).value;
              }
              break;
            case 'first-input':
              this.vitals.firstInputDelay = (entry as any).processingStart - entry.startTime;
              break;
          }
        }
      });

      // Start observing
      this.observer.observe({ entryTypes: ['paint', 'largest-contentful-paint', 'layout-shift', 'first-input'] });
    } catch (error) {
      console.warn('Performance observer initialization failed:', error);
    }
  }

  /**
   * Measure page load performance
   */
  private measurePageLoad(): void {
    if (typeof window === 'undefined') return;

    window.addEventListener('load', () => {
      const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      
      if (navigation) {
        this.vitals.pageLoadTime = navigation.loadEventEnd - navigation.fetchStart;
        this.vitals.domContentLoadedTime = navigation.domContentLoadedEventEnd - navigation.fetchStart;
        this.vitals.timeToInteractive = navigation.domInteractive - navigation.fetchStart;
      }
    });
  }

  /**
   * Measure component performance
   */
  measureComponentPerformance(componentName: string, renderStart: number, renderEnd: number): void {
    const renderTime = renderEnd - renderStart;
    const existing = this.componentMetrics.get(componentName);

    if (existing) {
      existing.updateCount++;
      existing.lastUpdateTime = renderTime;
      existing.renderTime = (existing.renderTime + renderTime) / 2; // Average render time
    } else {
      this.componentMetrics.set(componentName, {
        componentName,
        renderTime,
        mountTime: renderTime,
        updateCount: 1,
        lastUpdateTime: renderTime,
      });
    }
  }

  /**
   * Get current performance metrics
   */
  getPerformanceMetrics(): PerformanceMetrics {
    return {
      pageLoadTime: this.vitals.pageLoadTime || 0,
      domContentLoadedTime: this.vitals.domContentLoadedTime || 0,
      firstContentfulPaint: this.vitals.firstContentfulPaint || 0,
      largestContentfulPaint: this.vitals.largestContentfulPaint || 0,
      cumulativeLayoutShift: this.vitals.cumulativeLayoutShift || 0,
      firstInputDelay: this.vitals.firstInputDelay || 0,
      timeToInteractive: this.vitals.timeToInteractive || 0,
    };
  }

  /**
   * Get component performance metrics
   */
  getComponentMetrics(): ComponentPerformanceMetrics[] {
    return Array.from(this.componentMetrics.values());
  }

  /**
   * Get slow components (render time > threshold)
   */
  getSlowComponents(threshold: number = 16): ComponentPerformanceMetrics[] {
    return this.getComponentMetrics().filter(metric => metric.renderTime > threshold);
  }

  /**
   * Measure bundle performance
   */
  getBundleMetrics(): BundleMetrics {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const jsResources = resources.filter(resource => 
      resource.name.includes('.js') && !resource.name.includes('node_modules')
    );

    const chunkSizes: Record<string, number> = {};
    let totalBundleSize = 0;

    jsResources.forEach(resource => {
      const size = resource.transferSize || 0;
      const chunkName = this.extractChunkName(resource.name);
      chunkSizes[chunkName] = size;
      totalBundleSize += size;
    });

    return {
      totalBundleSize,
      chunkSizes,
      loadedChunks: Object.keys(chunkSizes),
      lazyLoadedComponents: this.getLazyLoadedComponents(),
    };
  }

  /**
   * Report performance metrics to analytics
   */
  reportMetrics(): void {
    const metrics = this.getPerformanceMetrics();
    const componentMetrics = this.getComponentMetrics();
    const bundleMetrics = this.getBundleMetrics();

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.group('🚀 Performance Metrics');
      console.table(metrics);
      console.group('📊 Component Metrics');
      console.table(componentMetrics);
      console.groupEnd();
      console.group('📦 Bundle Metrics');
      console.table(bundleMetrics.chunkSizes);
      console.log('Total Bundle Size:', this.formatBytes(bundleMetrics.totalBundleSize));
      console.groupEnd();
      console.groupEnd();
    }

    // Send to analytics service in production
    if (process.env.NODE_ENV === 'production') {
      this.sendToAnalytics({
        metrics,
        componentMetrics,
        bundleMetrics,
        timestamp: Date.now(),
        userAgent: navigator.userAgent,
        url: window.location.href,
      });
    }
  }

  /**
   * Check if performance is within acceptable thresholds
   */
  checkPerformanceThresholds(): {
    isGood: boolean;
    warnings: string[];
    scores: Record<string, number>;
  } {
    const metrics = this.getPerformanceMetrics();
    const warnings: string[] = [];
    const scores: Record<string, number> = {};

    // Core Web Vitals thresholds
    const thresholds = {
      firstContentfulPaint: 1800, // 1.8s
      largestContentfulPaint: 2500, // 2.5s
      firstInputDelay: 100, // 100ms
      cumulativeLayoutShift: 0.1, // 0.1
      pageLoadTime: 3000, // 3s
    };

    // Check each metric
    Object.entries(thresholds).forEach(([metric, threshold]) => {
      const value = metrics[metric as keyof PerformanceMetrics];
      const score = Math.max(0, 100 - (value / threshold) * 100);
      scores[metric] = Math.round(score);

      if (value > threshold) {
        warnings.push(`${metric}: ${value}ms exceeds threshold of ${threshold}ms`);
      }
    });

    // Check component performance
    const slowComponents = this.getSlowComponents();
    if (slowComponents.length > 0) {
      warnings.push(`${slowComponents.length} components have slow render times`);
    }

    // Check bundle size
    const bundleMetrics = this.getBundleMetrics();
    if (bundleMetrics.totalBundleSize > 1024 * 1024) { // 1MB
      warnings.push(`Bundle size (${this.formatBytes(bundleMetrics.totalBundleSize)}) is large`);
    }

    const averageScore = Object.values(scores).reduce((sum, score) => sum + score, 0) / Object.values(scores).length;

    return {
      isGood: warnings.length === 0 && averageScore >= 80,
      warnings,
      scores,
    };
  }

  /**
   * Optimize performance based on current metrics
   */
  suggestOptimizations(): string[] {
    const suggestions: string[] = [];
    const metrics = this.getPerformanceMetrics();
    const bundleMetrics = this.getBundleMetrics();
    const slowComponents = this.getSlowComponents();

    // Page load optimizations
    if (metrics.pageLoadTime > 3000) {
      suggestions.push('Consider code splitting and lazy loading to reduce initial bundle size');
    }

    if (metrics.firstContentfulPaint > 1800) {
      suggestions.push('Optimize critical rendering path and reduce render-blocking resources');
    }

    if (metrics.largestContentfulPaint > 2500) {
      suggestions.push('Optimize largest content elements (images, text blocks)');
    }

    if (metrics.cumulativeLayoutShift > 0.1) {
      suggestions.push('Add size attributes to images and reserve space for dynamic content');
    }

    if (metrics.firstInputDelay > 100) {
      suggestions.push('Reduce JavaScript execution time and break up long tasks');
    }

    // Bundle optimizations
    if (bundleMetrics.totalBundleSize > 1024 * 1024) {
      suggestions.push('Bundle size is large. Consider tree shaking and removing unused dependencies');
    }

    // Component optimizations
    if (slowComponents.length > 0) {
      suggestions.push(`${slowComponents.length} components are slow. Consider memoization and virtualization`);
    }

    return suggestions;
  }

  /**
   * Clean up performance observer
   */
  cleanup(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  // Private helper methods

  private extractChunkName(url: string): string {
    const match = url.match(/\/([^\/]+)\.js$/);
    return match ? match[1] : 'unknown';
  }

  private getLazyLoadedComponents(): string[] {
    // This would track dynamically imported components
    // For now, return empty array
    return [];
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  private sendToAnalytics(data: any): void {
    // Send performance data to analytics service
    // This would integrate with your analytics provider
    console.log('Sending performance data to analytics:', data);
  }
}

// Create singleton instance
export const performanceMonitor = new PerformanceMonitor();

/**
 * React hook for component performance monitoring
 */
export function usePerformanceMonitoring(componentName: string) {
  const startTime = performance.now();

  React.useEffect(() => {
    const endTime = performance.now();
    performanceMonitor.measureComponentPerformance(componentName, startTime, endTime);
  });

  return {
    measureRender: (callback: () => void) => {
      const renderStart = performance.now();
      callback();
      const renderEnd = performance.now();
      performanceMonitor.measureComponentPerformance(componentName, renderStart, renderEnd);
    },
  };
}

/**
 * Higher-order component for performance monitoring
 */
export function withPerformanceMonitoring<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  componentName?: string
) {
  const displayName = componentName || WrappedComponent.displayName || WrappedComponent.name || 'Component';

  const WithPerformanceMonitoring = (props: P) => {
    const startTime = performance.now();

    React.useEffect(() => {
      const endTime = performance.now();
      performanceMonitor.measureComponentPerformance(displayName, startTime, endTime);
    });

    return <WrappedComponent {...props} />;
  };

  WithPerformanceMonitoring.displayName = `withPerformanceMonitoring(${displayName})`;
  return WithPerformanceMonitoring;
}

/**
 * Performance monitoring decorator
 */
export function PerformanceMonitored(componentName?: string) {
  return function <P extends object>(WrappedComponent: React.ComponentType<P>) {
    return withPerformanceMonitoring(WrappedComponent, componentName);
  };
}

export default performanceMonitor;