# TASK.md - 福祉支援フェイスシート管理システム実装タスク

## 🚀 即座に実行するタスク

### タスク1: プロジェクト初期化
```bash
# プロジェクトディレクトリの作成
mkdir -p ~/AI-Workspace/welfare-support-system/{workflows,scripts,docs,config,test-data}
cd ~/AI-Workspace/welfare-support-system

# 設定ファイルの作成
touch config/api-keys.env
touch config/neo4j-config.json
touch config/google-drive-config.json
```

### タスク2: n8nワークフロー基本構造の作成
1. n8nを起動
2. 新規ワークフローを作成: "welfare-facesheet-ocr"
3. 以下のノードを配置:
   - Google Drive Trigger
   - Google Drive (ファイル取得)
   - HTTP Request (Mistral AI OCR)
   - Code (データ抽出)
   - HTTP Request (Neo4j)

## 📋 段階的実装タスク

### Phase 1: Google Drive連携（Day 1-2）

#### タスク1.1: Google Cloud設定
```
1. Google Cloud Consoleにアクセス
2. 新規プロジェクト作成: "welfare-support-system"
3. Google Drive APIを有効化
4. サービスアカウントを作成
5. JSONキーをダウンロード → config/google-service-account.json
```

#### タスク1.2: フォルダ構造作成
```
Google Drive内:
マイドライブ/
  └── AI-Managed-Sheets/
      └── welfare-support/
          ├── input/      # PDFアップロード用
          ├── processed/  # 処理済みファイル
          └── error/      # エラーファイル
```

#### タスク1.3: n8nでGoogle Drive Triggerノード設定
```javascript
設定項目:
- Trigger On: File Created
- Folder: /AI-Managed-Sheets/welfare-support/input
- Poll Times: Every 5 minutes
- File Type: pdf
```

### Phase 2: OCR処理実装（Day 3-4）

#### タスク2.1: Mistral AI APIセットアップ
```javascript
// config/api-keys.envに追加
MISTRAL_API_KEY=your_api_key_here
MISTRAL_API_ENDPOINT=https://api.mistral.ai/v1/vision
```

#### タスク2.2: OCR処理Codeノード作成
```javascript
// scripts/ocr-processor.js として保存
const performOCR = async (pdfBuffer) => {
  const formData = new FormData();
  formData.append('file', pdfBuffer);
  formData.append('options', JSON.stringify({
    language: 'ja',
    detectTables: true,
    detectHandwriting: true
  }));
  
  // API呼び出し処理
  return await callMistralAPI(formData);
};
```

#### タスク2.3: データ抽出パターン作成
```javascript
// scripts/extraction-patterns.js
const patterns = {
  // 基本情報
  anonymousId: /利用者ID[：:]\s*(\S+)/,
  registrationDate: /登録日[：:]\s*(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})/,
  
  // 障害情報
  disabilityCategory: /障害種別[：:]\s*(.+?)(?=\s|$)/,
  disabilityLevel: /障害[区分等]級[：:]\s*(.+?)(?=\s|$)/,
  certificateType: /手帳[の]?種類[：:]\s*(.+?)(?=\s|$)/,
  
  // 支援情報
  primarySupport: /主[な]?支援機関[：:]\s*(.+?)(?=\s|$)/,
  supportServices: /利用サービス[：:]\s*(.+?)(?=\n|$)/m,
  
  // 生活歴（カテゴリ化用）
  educationHistory: /学歴[・]?教育歴[：:]\s*(.+?)(?=\n\n|$)/ms,
  workHistory: /職歴[・]?就労歴[：:]\s*(.+?)(?=\n\n|$)/ms,
  livingHistory: /生活歴[：:]\s*(.+?)(?=\n\n|$)/ms
};
```

### Phase 3: Neo4j データベース構築（Day 5-6）

#### タスク3.1: Neo4j初期セットアップ
```bash
# Dockerを使用する場合
docker run -d \
  --name welfare-neo4j \
  -p 7474:7474 -p 7687:7687 \
  -e NEO4J_AUTH=neo4j/your_password_here \
  -v ~/neo4j/data:/data \
  -v ~/neo4j/logs:/logs \
  neo4j:latest
```

#### タスク3.2: スキーマとインデックス作成
```cypher
// scripts/neo4j-schema.cypher
// インデックス作成
CREATE INDEX user_id_index FOR (u:User) ON (u.id);
CREATE INDEX disability_category_index FOR (d:DisabilityCategory) ON (d.category);
CREATE INDEX org_name_index FOR (o:SupportOrganization) ON (o.name);

// 制約作成
CREATE CONSTRAINT unique_user_id ON (u:User) ASSERT u.id IS UNIQUE;
```

#### タスク3.3: データ投入用Cypherクエリテンプレート
```javascript
// scripts/cypher-templates.js
const cypherTemplates = {
  createUser: `
    CREATE (u:User {
      id: $anonymousId,
      registeredAt: datetime($registrationDate),
      lastUpdated: datetime()
    })
    RETURN u
  `,
  
  linkDisability: `
    MATCH (u:User {id: $userId})
    MERGE (d:DisabilityCategory {
      category: $category,
      level: $level
    })
    CREATE (u)-[:HAS_DISABILITY {
      diagnosedAt: date($diagnosisDate),
      isPrimary: $isPrimary
    }]->(d)
  `,
  
  linkSupport: `
    MATCH (u:User {id: $userId})
    MERGE (o:SupportOrganization {name: $orgName})
    MERGE (s:SupportService {
      name: $serviceName,
      type: $serviceType
    })
    CREATE (u)-[:RECEIVES_SUPPORT {
      startDate: date($startDate),
      frequency: $frequency,
      isActive: true
    }]->(s)
    CREATE (o)-[:PROVIDES]->(s)
  `
};
```

### Phase 4: エラーハンドリングとログ（Day 7）

#### タスク4.1: エラーハンドリング実装
```javascript
// scripts/error-handler.js
const handleError = async (error, context) => {
  const errorLog = {
    timestamp: new Date().toISOString(),
    context: context,
    error: {
      message: error.message,
      type: error.constructor.name
    },
    // 個人情報は含めない
    fileId: context.fileId || 'unknown'
  };
  
  // ログ記録
  await logError(errorLog);
  
  // ファイル移動
  if (context.filePath) {
    await moveToErrorFolder(context.filePath);
  }
};
```

#### タスク4.2: 監査ログ実装
```javascript
// scripts/audit-logger.js
const auditLog = async (action, details) => {
  const log = {
    timestamp: new Date().toISOString(),
    action: action,
    user: process.env.SYSTEM_USER || 'system',
    details: sanitizeDetails(details)
  };
  
  // Neo4jに監査ログを保存
  await saveAuditLog(log);
};
```

### Phase 5: テストとバリデーション（Day 8-9）

#### タスク5.1: テストデータ作成
```
test-data/
├── sample-facesheet-1.pdf  # 正常ケース
├── sample-facesheet-2.pdf  # 手書き混在
├── sample-facesheet-3.pdf  # 不完全データ
└── test-patterns.json      # 期待される抽出結果
```

#### タスク5.2: 統合テストスクリプト
```javascript
// scripts/integration-test.js
const runIntegrationTest = async () => {
  console.log('=== 統合テスト開始 ===');
  
  // 1. PDFアップロードシミュレーション
  // 2. OCR処理確認
  // 3. データ抽出検証
  // 4. Neo4j保存確認
  // 5. エラーケーステスト
  
  return testResults;
};
```

## 🔍 検証タスク

### 検証1: プライバシー保護確認
- [ ] 個人識別情報が保存されていないことを確認
- [ ] ログに個人情報が含まれていないことを確認
- [ ] 匿名IDの一意性と追跡不可能性を確認

### 検証2: データ品質確認
- [ ] OCR認識率の測定（目標: 95%以上）
- [ ] データ抽出精度の測定
- [ ] エラー率の測定と改善点の特定

### 検証3: パフォーマンス測定
- [ ] 1ファイルあたりの処理時間測定
- [ ] 同時処理可能なファイル数の確認
- [ ] Neo4jクエリの応答時間測定

## 🚨 トラブルシューティング用タスク

### 問題: OCR精度が低い
```javascript
// 対策: OCRパラメータの調整
const improvedOCRConfig = {
  language: 'ja',
  dpi: 300,
  psm: 3, // ページセグメンテーションモード
  oem: 3, // OCRエンジンモード
  preprocessing: {
    deskew: true,
    removeNoise: true,
    improveContrast: true
  }
};
```

### 問題: Neo4j接続エラー
```javascript
// 対策: リトライロジックの実装
const connectWithRetry = async (maxRetries = 3) => {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await neo4j.connect();
    } catch (error) {
      console.log(`接続試行 ${i + 1}/${maxRetries} 失敗`);
      await sleep(1000 * Math.pow(2, i)); // exponential backoff
    }
  }
  throw new Error('Neo4j接続失敗');
};
```

## 📝 ドキュメント作成タスク

### ドキュメント1: 運用マニュアル
- システムの起動・停止手順
- 日常的な監視項目
- トラブル時の対応手順

### ドキュメント2: データ仕様書
- フェイスシートのフォーマット
- 抽出対象項目の定義
- データベーススキーマ

### ドキュメント3: セキュリティガイドライン
- アクセス権限の管理方法
- データの取り扱い注意事項
- インシデント対応手順