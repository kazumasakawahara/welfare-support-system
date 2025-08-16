# 北九州市障害者支援システム
# Kitakyushu City Disability Support System

知的障害者・精神障害者の生活面・日中活動面での支援体制をNeo4jとCypherを使用して可視化し、日々の記録を蓄積・分析できるWebアプリケーションです。

## 技術スタック

### フロントエンド
- React 18 with TypeScript
- Material-UI (MUI)
- D3.js / Neo4j-vis.js
- React Query
- Vite

### バックエンド
- Node.js with Express.js
- TypeScript
- Neo4j (グラフデータベース)
- PostgreSQL (リレーショナルデータベース)
- Redis (キャッシュ)
- Prisma ORM

### インフラ
- Docker & Docker Compose
- Nginx (本番環境)

## セットアップ手順

### 1. 前提条件
- Node.js 18以上
- Docker & Docker Compose
- Git

### 2. リポジトリのクローン
```bash
git clone <repository-url>
cd disability-support-system
```

### 3. 環境変数の設定
```bash
# ルートディレクトリ
cp .env.example .env

# バックエンド
cp backend/.env.example backend/.env
```

### 4. データベースの起動
```bash
# Docker Composeでデータベースを起動
npm run docker:up

# ログの確認
npm run docker:logs
```

### 5. 依存関係のインストール
```bash
# ルートディレクトリで実行（ワークスペース全体）
npm install
```

### 6. データベースの初期化
```bash
# PostgreSQLのマイグレーション
cd backend
npm run db:migrate
npm run db:generate

# サンプルデータの投入
npm run db:seed
```

### 7. 開発サーバーの起動
```bash
# ルートディレクトリで実行（フロントエンド・バックエンド同時起動）
npm run dev

# または個別に起動
npm run dev:backend  # バックエンドのみ
npm run dev:frontend # フロントエンドのみ
```

## アクセス情報

### アプリケーション
- フロントエンド: http://localhost:3000
- バックエンドAPI: http://localhost:3001

### データベース管理
- Neo4j Browser: http://localhost:7474
  - ユーザー: neo4j
  - パスワード: password123
- pgAdmin: http://localhost:8080
  - Email: admin@example.com
  - パスワード: admin123

### データベース接続情報
- PostgreSQL: localhost:5432
- Neo4j: bolt://localhost:7687
- Redis: localhost:6379

## 北九州市の対象地域

本システムは北九州市の以下の7区を対象としています：

1. **門司区** (Moji-ku)
2. **小倉北区** (Kokura Kita-ku)
3. **小倉南区** (Kokura Minami-ku)
4. **若松区** (Wakamatsu-ku)
5. **八幡東区** (Yahata Higashi-ku)
6. **八幡西区** (Yahata Nishi-ku)
7. **戸畑区** (Tobata-ku)

## 開発コマンド

```bash
# 開発サーバー起動
npm run dev

# ビルド
npm run build

# テスト実行
npm run test

# リンター実行
npm run lint

# フォーマッター実行
npm run format

# Docker操作
npm run docker:up    # データベース起動
npm run docker:down  # データベース停止
npm run docker:logs  # ログ確認
```

## プロジェクト構造

```
disability-support-system/
├── frontend/           # React TypeScript フロントエンド
├── backend/            # Node.js Express バックエンド
├── database/           # データベース初期化スクリプト
│   ├── postgres-init/  # PostgreSQL初期化
│   └── neo4j-init/     # Neo4j初期化
├── docker-compose.yml  # Docker Compose設定
└── README.md
```

## ライセンス

このプロジェクトは北九州市の障害者支援業務のために開発されています。