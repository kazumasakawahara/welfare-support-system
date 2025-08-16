# 設計文書

## 概要

知的障害者・精神障害者支援システムは、Neo4jグラフデータベースを中心とした支援体制可視化システムです。Webベースのインターフェースを通じて、対象者の情報管理、支援記録の蓄積、関係性の可視化、そして将来的なAI支援提案機能を提供します。

## アーキテクチャ

### システム全体構成

```mermaid
graph TB
    subgraph "フロントエンド層"
        A[React/TypeScript SPA]
        B[グラフ可視化コンポーネント]
        C[ダッシュボード]
    end
    
    subgraph "バックエンド層"
        D[Node.js/Express API]
        E[認証・認可サービス]
        F[ファイル管理サービス]
    end
    
    subgraph "データ層"
        G[Neo4j グラフDB]
        H[PostgreSQL リレーショナルDB]
        I[Redis キャッシュ]
    end
    
    subgraph "外部連携"
        J[agno AI エージェント]
        K[ファイルストレージ]
    end
    
    A --> D
    B --> D
    C --> D
    D --> E
    D --> F
    D --> G
    D --> H
    D --> I
    D --> J
    F --> K
```

### 技術スタック

**フロントエンド:**
- React 18 with TypeScript
- Material-UI (MUI) for UI components
- D3.js for custom graph visualizations
- Neo4j-vis.js for Neo4j graph rendering
- React Query for state management
- React Router for navigation

**バックエンド:**
- Node.js with Express.js
- TypeScript for type safety
- JWT for authentication
- Multer for file uploads
- Neo4j JavaScript driver
- PostgreSQL with Prisma ORM

**データベース:**
- Neo4j 5.x for graph data (relationships, support networks)
- PostgreSQL 15 for structured data (user info, records, metadata)
- Redis for session management and caching

**インフラ:**
- Docker containers for development and deployment
- Nginx as reverse proxy
- Let's Encrypt for SSL certificates

## コンポーネントと インターフェース

### 1. ユーザー管理コンポーネント

**AuthService**
```typescript
interface AuthService {
  login(credentials: LoginCredentials): Promise<AuthResult>
  logout(): Promise<void>
  getCurrentUser(): Promise<User>
  hasPermission(resource: string, action: string): boolean
}

interface User {
  id: string
  username: string
  role: 'admin' | 'supporter' | 'viewer'
  permissions: Permission[]
  lastLogin: Date
}
```

### 2. 対象者管理コンポーネント

**ClientService**
```typescript
interface ClientService {
  createClient(client: CreateClientRequest): Promise<Client>
  updateClient(id: string, updates: UpdateClientRequest): Promise<Client>
  getClient(id: string): Promise<Client>
  searchClients(criteria: SearchCriteria): Promise<Client[]>
}

interface Client {
  id: string
  personalInfo: PersonalInfo
  disabilityInfo: DisabilityInfo
  administrativeInfo: AdministrativeInfo
  createdAt: Date
  updatedAt: Date
}

interface DisabilityInfo {
  handbookType: 'intellectual' | 'mental' | 'physical'
  handbookGrade: string
  handbookExpiry: Date
  supportLevel: 1 | 2 | 3 | 4 | 5 | 6
  supportLevelExpiry: Date
  issuingAuthority: string
}
```

### 3. グラフ可視化コンポーネント

**GraphService**
```typescript
interface GraphService {
  getSupportNetwork(clientId: string): Promise<SupportNetwork>
  updateRelationship(relationship: Relationship): Promise<void>
  queryGraph(cypherQuery: string): Promise<GraphResult>
  exportGraph(format: 'json' | 'csv' | 'pdf'): Promise<Blob>
}

interface SupportNetwork {
  nodes: GraphNode[]
  relationships: GraphRelationship[]
  metadata: NetworkMetadata
}

interface GraphNode {
  id: string
  type: 'client' | 'supporter' | 'service' | 'facility'
  properties: Record<string, any>
  position?: { x: number, y: number }
}
```

### 4. 記録管理コンポーネント

**RecordService**
```typescript
interface RecordService {
  createRecord(record: CreateRecordRequest): Promise<SupportRecord>
  updateRecord(id: string, updates: UpdateRecordRequest): Promise<SupportRecord>
  getRecords(clientId: string, filters: RecordFilters): Promise<SupportRecord[]>
  searchRecords(query: SearchQuery): Promise<SupportRecord[]>
}

interface SupportRecord {
  id: string
  clientId: string
  date: Date
  type: 'positive' | 'issue' | 'response' | 'general'
  title: string
  content: string
  tags: string[]
  attachments: Attachment[]
  createdBy: string
  createdAt: Date
}
```

### 5. AI連携コンポーネント（将来実装）

**AIService**
```typescript
interface AIService {
  generateSuggestions(clientId: string): Promise<AISuggestion[]>
  analyzeRecords(clientId: string, period: DateRange): Promise<AIAnalysis>
  predictRisks(clientId: string): Promise<RiskPrediction[]>
}

interface AISuggestion {
  id: string
  type: 'service' | 'support_method' | 'resource'
  title: string
  description: string
  reasoning: string
  confidence: number
  references: string[]
}
```

## データモデル

### Neo4jグラフモデル

**ノードタイプ:**
- `Client`: 対象者
- `Supporter`: 支援者
- `Service`: サービス事業所
- `Facility`: 施設
- `Government`: 行政機関

**リレーションシップタイプ:**
- `SUPPORTS`: 支援関係
- `USES_SERVICE`: サービス利用
- `WORKS_AT`: 勤務関係
- `MANAGES`: 管理関係
- `COORDINATES_WITH`: 連携関係

```cypher
// サンプルグラフ構造
CREATE (c:Client {id: 'client-001', name: '田中太郎', age: 25})
CREATE (s:Supporter {id: 'supporter-001', name: '佐藤花子', role: '生活支援員'})
CREATE (f:Facility {id: 'facility-001', name: 'あおぞら作業所', type: '就労継続支援B型'})
CREATE (g:Government {id: 'gov-001', name: '○○市障害福祉課'})

CREATE (s)-[:SUPPORTS {since: '2023-01-01', type: '生活支援'}]->(c)
CREATE (c)-[:USES_SERVICE {since: '2023-02-01', frequency: '週5日'}]->(f)
CREATE (g)-[:MANAGES {type: '支援区分認定'}]->(c)
```

### PostgreSQLリレーショナルモデル

**主要テーブル:**
- `users`: システムユーザー
- `clients`: 対象者基本情報
- `disability_info`: 障害情報
- `support_records`: 支援記録
- `attachments`: 添付ファイル
- `audit_logs`: 監査ログ

## エラーハンドリング

### エラー分類と対応

1. **バリデーションエラー**
   - 入力データの形式チェック
   - 必須項目の確認
   - ユーザーフレンドリーなエラーメッセージ表示

2. **認証・認可エラー**
   - 未認証アクセスの検出
   - 権限不足の処理
   - セキュリティログの記録

3. **データベースエラー**
   - 接続エラーの自動リトライ
   - トランザクションのロールバック
   - データ整合性エラーの処理

4. **外部API連携エラー**
   - タイムアウト処理
   - レート制限対応
   - フォールバック機能

### エラーログ設計

```typescript
interface ErrorLog {
  id: string
  timestamp: Date
  level: 'error' | 'warn' | 'info'
  component: string
  message: string
  stackTrace?: string
  userId?: string
  clientId?: string
  metadata: Record<string, any>
}
```

## テスト戦略

### 1. 単体テスト
- Jest + React Testing Library (フロントエンド)
- Jest + Supertest (バックエンドAPI)
- Neo4j Test Harness (グラフクエリ)
- カバレッジ目標: 80%以上

### 2. 統合テスト
- API エンドポイントテスト
- データベース連携テスト
- 認証フローテスト
- ファイルアップロードテスト

### 3. E2Eテスト
- Playwright を使用
- 主要ユーザーフローの自動化
- 異なるブラウザでの動作確認

### 4. パフォーマンステスト
- Neo4j クエリ性能測定
- API レスポンス時間測定
- 同時接続負荷テスト

### 5. セキュリティテスト
- 脆弱性スキャン
- 認証・認可テスト
- データ暗号化確認
- OWASP Top 10 対応確認

## セキュリティ設計

### データ保護
- 個人情報の AES-256 暗号化
- データベース接続の TLS 暗号化
- パスワードの bcrypt ハッシュ化
- 機密データのマスキング表示

### アクセス制御
- JWT トークンベース認証
- ロールベースアクセス制御 (RBAC)
- API レート制限
- セッション管理

### 監査とログ
- 全ユーザーアクションのログ記録
- データアクセスの追跡
- 異常アクセスの検出
- 定期的なセキュリティ監査

## パフォーマンス最適化

### データベース最適化
- Neo4j インデックス設計
- PostgreSQL クエリ最適化
- Redis キャッシュ戦略
- データベース接続プール

### フロントエンド最適化
- コード分割とレイジーローディング
- 画像最適化
- CDN 活用
- Service Worker によるキャッシュ

### API最適化
- GraphQL による効率的なデータ取得
- ページネーション実装
- 圧縮とキャッシュヘッダー
- 非同期処理の活用