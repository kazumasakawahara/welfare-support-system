/**
 * Frontend performance optimization service
 * 北九州市障害者支援システム フロントエンドパフォーマンス最適化サービス
 */

export interface PerformanceMetrics {
  navigation: {
    loadTime: number;
    domContentLoaded: number;
    firstContentfulPaint: number;
    largestContentfulPaint: number;
    firstInputDelay: number;
    cumulativeLayoutShift: number;
  };
  resources: {
    totalSize: number;
    jsSize: number;
    cssSize: number;
    imageSize: number;
    resourceCount: number;
  };
  memory: {
    usedJSHeapSize: number;
    totalJSHeapSize: number;
    jsHeapSizeLimit: number;
  };
  connection: {
    effectiveType: string;
    downlink: number;
    rtt: number;
  };
}

export interface ComponentPerformance {
  componentName: string;
  renderTime: number;
  updateCount: number;
  averageRenderTime: number;
  lastRenderTime: Date;
}

class PerformanceService {
  private componentMetrics: Map<string, ComponentPerformance> = new Map();
  private observer?: PerformanceObserver;
  private isMonitoring = false;

  constructor() {
    this.initializePerformanceMonitoring();
  }

  /**
   * Initialize performance monitoring
   */
  private initializePerformanceMonitoring(): void {
    if (typeof window === 'undefined' || this.isMonitoring) {
      return;
    }

    this.isMonitoring = true;

    // Monitor Core Web Vitals
    this.observeWebVitals();

    // Monitor resource loading
    this.observeResourceTiming();

    // Monitor long tasks
    this.observeLongTasks();
  }

  /**
   * Get current performance metrics
   */
  async getPerformanceMetrics(): Promise<PerformanceMetrics> {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    
    // Calculate resource sizes
    let totalSize = 0;
    let jsSize = 0;
    let cssSize = 0;
    let imageSize = 0;

    resources.forEach(resource => {
      const size = resource.transferSize || 0;
      totalSize += size;

      if (resource.name.includes('.js')) {
        jsSize += size;
      } else if (resource.name.includes('.css')) {
        cssSize += size;
      } else if (resource.name.match(/\.(png|jpg|jpeg|gif|svg|webp)$/)) {
        imageSize += size;
      }
    });

    // Get memory information
    const memory = (performance as any).memory || {
      usedJSHeapSize: 0,
      totalJSHeapSize: 0,
      jsHeapSizeLimit: 0
    };

    // Get connection information
    const connection = (navigator as any).connection || {
      effectiveType: 'unknown',
      downlink: 0,
      rtt: 0
    };

    // Get Web Vitals
    const webVitals = await this.getWebVitals();

    return {
      navigation: {
        loadTime: navigation.loadEventEnd - navigation.navigationStart,
        domContentLoaded: navigation.domContentLoadedEventEnd - navigation.navigationStart,
        firstContentfulPaint: webVitals.fcp,
        largestContentfulPaint: webVitals.lcp,
        firstInputDelay: webVitals.fid,
        cumulativeLayoutShift: webVitals.cls
      },
      resources: {
        totalSize,
        jsSize,
        cssSize,
        imageSize,
        resourceCount: resources.length
      },
      memory: {
        usedJSHeapSize: memory.usedJSHeapSize,
        totalJSHeapSize: memory.totalJSHeapSize,
        jsHeapSizeLimit: memory.jsHeapSizeLimit
      },
      connection: {
        effectiveType: connection.effectiveType,
        downlink: connection.downlink,
        rtt: connection.rtt
      }
    };
  }

  /**
   * Record component render performance
   */
  recordComponentRender(componentName: string, renderTime: number): void {
    const existing = this.componentMetrics.get(componentName);
    
    if (existing) {
      existing.updateCount++;
      existing.renderTime += renderTime;
      existing.averageRenderTime = existing.renderTime / existing.updateCount;
      existing.lastRenderTime = new Date();
    } else {
      this.componentMetrics.set(componentName, {
        componentName,
        renderTime,
        updateCount: 1,
        averageRenderTime: renderTime,
        lastRenderTime: new Date()
      });
    }

    // Log slow renders
    if (renderTime > 16) { // More than one frame at 60fps
      console.warn(`Slow render detected: ${componentName} took ${renderTime.toFixed(2)}ms`);
    }
  }

  /**
   * Get component performance statistics
   */
  getComponentPerformanceStats(): ComponentPerformance[] {
    return Array.from(this.componentMetrics.values())
      .sort((a, b) => b.averageRenderTime - a.averageRenderTime);
  }

  /**
   * Measure function execution time
   */
  measureFunction<T>(name: string, fn: () => T): T {
    const start = performance.now();
    const result = fn();
    const end = performance.now();
    
    console.log(`${name} took ${(end - start).toFixed(2)}ms`);
    return result;
  }

  /**
   * Measure async function execution time
   */
  async measureAsyncFunction<T>(name: string, fn: () => Promise<T>): Promise<T> {
    const start = performance.now();
    const result = await fn();
    const end = performance.now();
    
    console.log(`${name} took ${(end - start).toFixed(2)}ms`);
    return result;
  }

  /**
   * Optimize images by lazy loading
   */
  optimizeImages(): void {
    if ('IntersectionObserver' in window) {
      const imageObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const img = entry.target as HTMLImageElement;
            const src = img.dataset.src;
            if (src) {
              img.src = src;
              img.removeAttribute('data-src');
              imageObserver.unobserve(img);
            }
          }
        });
      });

      document.querySelectorAll('img[data-src]').forEach(img => {
        imageObserver.observe(img);
      });
    }
  }

  /**
   * Preload critical resources
   */
  preloadCriticalResources(resources: string[]): void {
    resources.forEach(resource => {
      const link = document.createElement('link');
      link.rel = 'preload';
      link.href = resource;
      
      if (resource.endsWith('.js')) {
        link.as = 'script';
      } else if (resource.endsWith('.css')) {
        link.as = 'style';
      } else if (resource.match(/\.(woff|woff2|ttf|otf)$/)) {
        link.as = 'font';
        link.crossOrigin = 'anonymous';
      }
      
      document.head.appendChild(link);
    });
  }

  /**
   * Enable service worker for caching
   */
  async enableServiceWorker(): Promise<void> {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        console.log('Service Worker registered:', registration);
      } catch (error) {
        console.error('Service Worker registration failed:', error);
      }
    }
  }

  /**
   * Get performance recommendations
   */
  async getPerformanceRecommendations(): Promise<string[]> {
    const metrics = await this.getPerformanceMetrics();
    const recommendations: string[] = [];

    // Check load time
    if (metrics.navigation.loadTime > 3000) {
      recommendations.push('ページの読み込み時間が3秒を超えています。リソースの最適化を検討してください。');
    }

    // Check bundle size
    if (metrics.resources.jsSize > 1024 * 1024) { // 1MB
      recommendations.push('JavaScriptバンドルサイズが1MBを超えています。コード分割を検討してください。');
    }

    // Check memory usage
    if (metrics.memory.usedJSHeapSize > 50 * 1024 * 1024) { // 50MB
      recommendations.push('メモリ使用量が多くなっています。メモリリークがないか確認してください。');
    }

    // Check LCP
    if (metrics.navigation.largestContentfulPaint > 2500) {
      recommendations.push('Largest Contentful Paint (LCP) が2.5秒を超えています。画像の最適化や重要なリソースの優先読み込みを検討してください。');
    }

    // Check CLS
    if (metrics.navigation.cumulativeLayoutShift > 0.1) {
      recommendations.push('Cumulative Layout Shift (CLS) が0.1を超えています。レイアウトの安定性を改善してください。');
    }

    // Check slow components
    const slowComponents = this.getComponentPerformanceStats()
      .filter(comp => comp.averageRenderTime > 16)
      .slice(0, 3);

    if (slowComponents.length > 0) {
      recommendations.push(`以下のコンポーネントの描画が遅くなっています: ${slowComponents.map(c => c.componentName).join(', ')}`);
    }

    return recommendations;
  }

  /**
   * Export performance data
   */
  exportPerformanceData(): {
    metrics: PerformanceMetrics | null;
    componentStats: ComponentPerformance[];
    timestamp: Date;
  } {
    return {
      metrics: null, // Will be populated asynchronously
      componentStats: this.getComponentPerformanceStats(),
      timestamp: new Date()
    };
  }

  /**
   * Private methods for Web Vitals monitoring
   */

  private observeWebVitals(): void {
    if (!('PerformanceObserver' in window)) {
      return;
    }

    // Observe paint timing
    try {
      const paintObserver = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          if (entry.name === 'first-contentful-paint') {
            console.log(`FCP: ${entry.startTime.toFixed(2)}ms`);
          }
        });
      });
      paintObserver.observe({ entryTypes: ['paint'] });
    } catch (error) {
      console.warn('Paint timing observation not supported');
    }

    // Observe layout shifts
    try {
      const clsObserver = new PerformanceObserver((list) => {
        let clsValue = 0;
        list.getEntries().forEach((entry: any) => {
          if (!entry.hadRecentInput) {
            clsValue += entry.value;
          }
        });
        if (clsValue > 0) {
          console.log(`CLS: ${clsValue.toFixed(4)}`);
        }
      });
      clsObserver.observe({ entryTypes: ['layout-shift'] });
    } catch (error) {
      console.warn('Layout shift observation not supported');
    }
  }

  private observeResourceTiming(): void {
    if (!('PerformanceObserver' in window)) {
      return;
    }

    try {
      const resourceObserver = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry: PerformanceResourceTiming) => {
          // Log slow resources
          if (entry.duration > 1000) {
            console.warn(`Slow resource: ${entry.name} took ${entry.duration.toFixed(2)}ms`);
          }
        });
      });
      resourceObserver.observe({ entryTypes: ['resource'] });
    } catch (error) {
      console.warn('Resource timing observation not supported');
    }
  }

  private observeLongTasks(): void {
    if (!('PerformanceObserver' in window)) {
      return;
    }

    try {
      const longTaskObserver = new PerformanceObserver((list) => {
        list.getEntries().forEach((entry) => {
          console.warn(`Long task detected: ${entry.duration.toFixed(2)}ms`);
        });
      });
      longTaskObserver.observe({ entryTypes: ['longtask'] });
    } catch (error) {
      console.warn('Long task observation not supported');
    }
  }

  private async getWebVitals(): Promise<{
    fcp: number;
    lcp: number;
    fid: number;
    cls: number;
  }> {
    return new Promise((resolve) => {
      const vitals = { fcp: 0, lcp: 0, fid: 0, cls: 0 };
      
      // This would typically use the web-vitals library
      // For now, we'll return default values
      setTimeout(() => resolve(vitals), 100);
    });
  }
}

// Create singleton instance
export const performanceService = new PerformanceService();

// React hook for component performance monitoring
export function usePerformanceMonitoring(componentName: string) {
  const recordRender = (renderTime: number) => {
    performanceService.recordComponentRender(componentName, renderTime);
  };

  return { recordRender };
}

export default PerformanceService;