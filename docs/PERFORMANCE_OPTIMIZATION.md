# パフォーマンス最適化ガイド

北九州市障害者支援システムのパフォーマンス最適化実装について説明します。

## 概要

このシステムでは以下のパフォーマンス最適化が実装されています：

1. **データベースクエリ最適化**
2. **フロントエンドバンドルサイズ最適化**
3. **キャッシュ戦略実装**
4. **負荷テスト実行と調整**

## 1. データベースクエリ最適化

### Neo4jクエリ最適化

#### 実装されている最適化
- **インデックス活用**: 頻繁に検索されるプロパティにインデックスを作成
- **クエリキャッシュ**: Redisを使用してクエリ結果をキャッシュ
- **バッチ処理**: 複数のデータを一度に処理
- **接続プール最適化**: 接続数とタイムアウトの調整

#### 使用方法
```typescript
// 最適化されたNeo4jサービスの使用
import { optimizedNeo4jService } from '../services/optimizedNeo4j.service';

// キャッシュ付きクエリ実行
const result = await optimizedNeo4jService.executeOptimizedQuery(
  'MATCH (c:Client {id: $clientId}) RETURN c',
  { clientId: 'client-001' },
  'client-query-001', // キャッシュキー
  300 // TTL（秒）
);

// 支援ネットワーク取得（キャッシュ付き）
const network = await optimizedNeo4jService.getSupportNetworkOptimized('client-001');
```

### PostgreSQLクエリ最適化

#### 実装されている最適化
- **インデックス戦略**: 検索条件に基づく複合インデックス
- **クエリプランニング**: 効率的なWHERE句とJOIN
- **ページネーション最適化**: OFFSET/LIMITの効率的な使用
- **接続プール管理**: Prismaの接続プール設定

#### 使用方法
```typescript
// 最適化されたクライアント検索
import { optimizedClientService } from '../services/optimizedClient.service';

const result = await optimizedClientService.searchClientsOptimized({
  name: '田中',
  handbookType: 'INTELLECTUAL',
  supportLevel: 3,
  page: 1,
  limit: 20
});
```

## 2. フロントエンドバンドルサイズ最適化

### Vite設定最適化

#### 実装されている最適化
- **コード分割**: ベンダーライブラリとアプリケーションコードの分離
- **Tree Shaking**: 未使用コードの除去
- **圧縮**: Gzip/Brotli圧縮
- **チャンク最適化**: 効率的なチャンク分割戦略

#### 設定例
```typescript
// vite.config.ts
export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('react') || id.includes('react-dom')) {
            return 'react-vendor';
          }
          if (id.includes('@mui')) {
            return 'mui-vendor';
          }
          // その他のチャンク分割ロジック
        }
      }
    }
  }
});
```

### パフォーマンス監視

#### React コンポーネント監視
```typescript
import { usePerformanceMonitoring } from '../hooks/usePerformanceMonitoring';

function MyComponent() {
  const { measureFunction, measureAsyncFunction } = usePerformanceMonitoring({
    componentName: 'MyComponent',
    trackRenders: true,
    warnThreshold: 16 // 60fps threshold
  });

  const handleClick = () => {
    measureFunction('handleClick', () => {
      // 処理内容
    });
  };

  return <div onClick={handleClick}>Content</div>;
}
```

## 3. キャッシュ戦略実装

### Redis キャッシュ

#### 実装されているキャッシュ戦略
- **階層キャッシュ**: 異なるTTLでデータを分類
- **キャッシュ無効化**: データ更新時の適切な無効化
- **キャッシュウォームアップ**: アプリケーション起動時の事前読み込み

#### キャッシュ設定
```typescript
// キャッシュTTL設定
const cacheConfig = {
  shortTTL: 300,    // 5分 - 頻繁に変更されるデータ
  defaultTTL: 3600, // 1時間 - 通常のデータ
  longTTL: 86400    // 24時間 - 静的データ
};

// キャッシュキープレフィックス
const keyPrefixes = {
  client: 'client:',
  supportNetwork: 'network:',
  analytics: 'analytics:',
  session: 'session:'
};
```

#### 使用方法
```typescript
import { cacheService } from '../services/cache.service';

// クライアントデータのキャッシュ
await cacheService.cacheClientData('client-001', clientData);

// 支援ネットワークのキャッシュ
await cacheService.cacheSupportNetwork('client-001', networkData);

// キャッシュ統計の取得
const stats = cacheService.getStats();
console.log(`Cache hit rate: ${stats.hitRate}%`);
```

## 4. 負荷テスト実行と調整

### 負荷テスト設定

#### テスト設定レベル
1. **Light**: 5ユーザー、1分間
2. **Medium**: 20ユーザー、5分間
3. **Heavy**: 100ユーザー、10分間

#### 実行方法
```bash
# 軽負荷テスト
npm run perf:load-test:light

# 中負荷テスト
npm run perf:load-test:medium

# 重負荷テスト
npm run perf:load-test:heavy
```

### パフォーマンス監視

#### バックエンド監視
```typescript
import { performanceMonitorService } from '../services/performance-monitor.service';

// 現在のメトリクス取得
const metrics = await performanceMonitorService.getCurrentMetrics();

// パフォーマンス統計取得
const summary = await performanceMonitorService.getPerformanceSummary('hour');
```

#### フロントエンド監視
```typescript
import { performanceService } from '../services/performance.service';

// パフォーマンスメトリクス取得
const metrics = await performanceService.getPerformanceMetrics();

// 推奨事項取得
const recommendations = await performanceService.getPerformanceRecommendations();
```

## パフォーマンス目標

### レスポンス時間目標
- **ヘルスチェック**: < 100ms
- **クライアント一覧**: < 1秒
- **クライアント検索**: < 2秒
- **支援ネットワーク**: < 3秒

### スループット目標
- **同時接続ユーザー**: 20名
- **リクエスト/秒**: 100 RPS
- **エラー率**: < 1%

### リソース使用量目標
- **メモリ使用量**: < 500MB
- **CPU使用率**: < 70%
- **キャッシュヒット率**: > 70%

## 監視とアラート

### パフォーマンス監視エンドポイント
```
GET /api/performance
```

レスポンス例：
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "metrics": {
    "api": {
      "requestsPerMinute": 45,
      "averageResponseTime": 250,
      "errorRate": 0.5
    },
    "cache": {
      "hitRate": 85.2,
      "memoryUsage": 67108864
    },
    "database": {
      "queryMetrics": {
        "averageResponseTime": 120,
        "slowQueries": 2,
        "totalQueries": 1500
      }
    }
  }
}
```

### アラート条件
- メモリ使用量 > 80%
- API エラー率 > 5%
- キャッシュヒット率 < 70%
- 平均レスポンス時間 > 2秒

## トラブルシューティング

### よくある問題と解決方法

#### 1. 遅いクエリ
**症状**: データベースクエリが遅い
**解決方法**:
- インデックスの確認と追加
- クエリプランの分析
- キャッシュの活用

#### 2. メモリリーク
**症状**: メモリ使用量が継続的に増加
**解決方法**:
- オブジェクトの適切な解放
- イベントリスナーのクリーンアップ
- キャッシュサイズの制限

#### 3. 高いCPU使用率
**症状**: CPU使用率が継続的に高い
**解決方法**:
- 非効率なループの最適化
- 非同期処理の活用
- バッチ処理の実装

## ベストプラクティス

### 開発時の注意点
1. **早期最適化を避ける**: まず動作するコードを書く
2. **測定してから最適化**: パフォーマンス問題を特定してから対処
3. **キャッシュの適切な使用**: データの整合性を保つ
4. **リソースの適切な解放**: メモリリークを防ぐ

### 本番環境での監視
1. **継続的な監視**: パフォーマンスメトリクスの定期確認
2. **アラート設定**: 閾値を超えた場合の通知
3. **ログ分析**: 遅いクエリやエラーの分析
4. **定期的な最適化**: パフォーマンスの継続的改善

## 参考資料

- [Neo4j Performance Tuning](https://neo4j.com/docs/operations-manual/current/performance/)
- [PostgreSQL Performance Tips](https://wiki.postgresql.org/wiki/Performance_Optimization)
- [React Performance](https://react.dev/learn/render-and-commit)
- [Vite Build Optimizations](https://vitejs.dev/guide/build.html)