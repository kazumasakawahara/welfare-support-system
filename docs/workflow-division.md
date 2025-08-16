# ワークフロー分割実装計画

## 📊 全体アーキテクチャ

```mermaid
graph TB
    WF1[WF1: ファイル監視・取得]
    WF2[WF2: OCR処理]
    WF3[WF3: データ抽出・検証]
    WF4[WF4: Neo4j保存]
    WF5[WF5: エラー処理・通知]
    
    WF1 -->|PDFファイル| WF2
    WF2 -->|OCRテキスト| WF3
    WF3 -->|構造化データ| WF4
    WF3 -->|エラー| WF5
    WF4 -->|完了通知| WF5
```

## 🔧 ワークフロー1: ファイル監視・取得

### 目的
Google Driveの指定フォルダを監視し、新しいPDFファイルを検出して取得

### 構成ノード
1. **Google Drive Trigger**
   - 監視フォルダ: `/AI-Managed-Sheets/welfare-support/input`
   - トリガー: ファイル作成時
   
2. **Google Drive**
   - アクション: ファイルダウンロード
   - 出力: バイナリデータ

3. **Code** (メタデータ準備)
   ```javascript
   // ファイル情報を次のWFに渡す形式に整形
   return {
     json: {
       fileId: $input.first().json.id,
       fileName: $input.first().json.name,
       uploadTime: new Date().toISOString(),
       fileSize: $binary.data.length,
       status: 'ready_for_ocr'
     },
     binary: $binary
   };
   ```

4. **Webhook** (WF2を呼び出し)
   - URL: `http://localhost:5678/webhook/wf2-ocr-process`
   - Method: POST

### テストデータ
- サンプルPDF 3種類（正常、手書き混在、低品質）

### 期待される出力
```json
{
  "fileId": "1abc...xyz",
  "fileName": "facesheet_001.pdf",
  "uploadTime": "2024-01-20T10:30:00Z",
  "fileSize": 524288,
  "status": "ready_for_ocr"
}
```

---

## 🔍 ワークフロー2: OCR処理

### 目的
PDFファイルをMistral AI（または他のOCRサービス）で文字認識

### 構成ノード
1. **Webhook Trigger**
   - Path: `/wf2-ocr-process`
   - 受信: WF1からのデータ

2. **HTTP Request** (Mistral AI OCR)
   - URL: Mistral AI Vision API
   - Headers: API認証
   - Body: PDFファイル

3. **Code** (レスポンス処理)
   ```javascript
   const ocrResult = $input.first().json;
   
   // OCR結果の検証
   if (!ocrResult.text || ocrResult.text.length < 100) {
     throw new Error('OCR結果が不十分です');
   }
   
   return {
     json: {
       fileId: $node["Webhook Trigger"].json.fileId,
       fileName: $node["Webhook Trigger"].json.fileName,
       ocrText: ocrResult.text,
       ocrConfidence: ocrResult.confidence || 0.95,
       ocrTimestamp: new Date().toISOString(),
       status: 'ready_for_extraction'
     }
   };
   ```

4. **Webhook** (WF3を呼び出し)
   - URL: `http://localhost:5678/webhook/wf3-data-extract`

### エラーハンドリング
- OCR失敗時はWF5（エラー処理）を呼び出し

### 期待される出力
```json
{
  "fileId": "1abc...xyz",
  "fileName": "facesheet_001.pdf",
  "ocrText": "利用者ID: FS2024001\n登録日: 2024/01/15\n...",
  "ocrConfidence": 0.97,
  "status": "ready_for_extraction"
}
```

---

## 📝 ワークフロー3: データ抽出・検証

### 目的
OCRテキストから必要な情報を抽出し、構造化データに変換

### 構成ノード
1. **Webhook Trigger**
   - Path: `/wf3-data-extract`

2. **Code** (データ抽出)
   ```javascript
   const text = $input.first().json.ocrText;
   
   // 抽出パターン定義
   const patterns = {
     userId: /利用者ID[：:]\s*(\S+)/,
     registDate: /登録日[：:]\s*(\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2})/,
     disability: /障害種別[：:]\s*(.+?)(?=\s|$)/,
     level: /障害[区分等]級[：:]\s*(.+?)(?=\s|$)/,
     certificate: /手帳種類[：:]\s*(.+?)(?=\s|$)/,
     support: /支援機関[：:]\s*(.+?)(?=\s|$)/
   };
   
   // データ抽出
   const extracted = {};
   for (const [key, pattern] of Object.entries(patterns)) {
     const match = text.match(pattern);
     extracted[key] = match ? match[1].trim() : null;
   }
   
   // 匿名化処理
   const anonymousData = {
     anonymousId: generateAnonymousId(),
     registrationDate: extracted.registDate,
     disability: {
       category: extracted.disability,
       level: extracted.level,
       certificateType: extracted.certificate
     },
     support: {
       organization: extracted.support
     }
   };
   
   return { json: anonymousData };
   ```

3. **Code** (データ検証)
   ```javascript
   // 必須項目チェック
   const required = ['disability.category', 'registrationDate'];
   const errors = [];
   
   for (const field of required) {
     if (!getNestedValue($input.first().json, field)) {
       errors.push(`必須項目 ${field} が欠落`);
     }
   }
   
   if (errors.length > 0) {
     // エラー処理へ
     return {
       json: {
         status: 'validation_error',
         errors: errors,
         data: $input.first().json
       }
     };
   }
   
   return {
     json: {
       status: 'ready_for_save',
       data: $input.first().json
     }
   };
   ```

4. **Switch** (成功/エラー分岐)
   - 成功: WF4へ
   - エラー: WF5へ

### 期待される出力
```json
{
  "status": "ready_for_save",
  "data": {
    "anonymousId": "USER_1705714200000_a3x9k2m5p",
    "registrationDate": "2024/01/15",
    "disability": {
      "category": "知的障害",
      "level": "A",
      "certificateType": "療育手帳"
    },
    "support": {
      "organization": "〇〇支援センター"
    }
  }
}
```

---

## 💾 ワークフロー4: Neo4j保存

### 目的
構造化データをNeo4jグラフデータベースに保存

### 構成ノード
1. **Webhook Trigger**
   - Path: `/wf4-neo4j-save`

2. **Code** (Cypherクエリ生成)
   ```javascript
   const data = $input.first().json.data;
   
   const queries = [
     // ユーザーノード作成
     {
       statement: `
         CREATE (u:User {
           id: $anonymousId,
           registeredAt: datetime($registDate)
         })
         RETURN u
       `,
       parameters: {
         anonymousId: data.anonymousId,
         registDate: data.registrationDate + 'T00:00:00'
       }
     },
     // 障害情報の関連付け
     {
       statement: `
         MATCH (u:User {id: $anonymousId})
         MERGE (d:DisabilityCategory {
           category: $category,
           level: $level
         })
         MERGE (c:Certificate {type: $certType})
         CREATE (u)-[:HAS_DISABILITY]->(d)
         CREATE (u)-[:HOLDS_CERTIFICATE]->(c)
       `,
       parameters: {
         anonymousId: data.anonymousId,
         category: data.disability.category,
         level: data.disability.level,
         certType: data.disability.certificateType
       }
     }
   ];
   
   return { json: { queries } };
   ```

3. **HTTP Request** (Neo4j Transaction)
   - URL: `http://localhost:7474/db/neo4j/tx/commit`
   - Method: POST
   - Auth: Basic (neo4j/password)
   - Body: `{{ $json.queries }}`

4. **Code** (結果処理)
   ```javascript
   const result = $input.first().json;
   
   if (result.errors && result.errors.length > 0) {
     throw new Error('Neo4j保存エラー: ' + result.errors[0].message);
   }
   
   return {
     json: {
       status: 'completed',
       savedAt: new Date().toISOString(),
       nodeCount: result.results.length
     }
   };
   ```

5. **Webhook** (WF5完了通知)

### 期待される出力
```json
{
  "status": "completed",
  "savedAt": "2024-01-20T10:35:00Z",
  "nodeCount": 2
}
```

---

## 🚨 ワークフロー5: エラー処理・通知

### 目的
エラーの記録、ファイル移動、管理者への通知

### 構成ノード
1. **Webhook Trigger** (複数パス)
   - `/wf5-error`: エラー処理
   - `/wf5-complete`: 完了処理

2. **Switch** (処理タイプ判定)

3. **Code** (エラー処理)
   ```javascript
   const errorInfo = $input.first().json;
   
   // エラーログ作成（個人情報除外）
   const errorLog = {
     timestamp: new Date().toISOString(),
     workflowStep: errorInfo.step || 'unknown',
     errorType: errorInfo.error?.type || 'general',
     errorMessage: sanitizeError(errorInfo.error?.message),
     fileId: errorInfo.fileId,
     fileName: errorInfo.fileName
   };
   
   function sanitizeError(message) {
     // 個人情報を除去
     return message?.replace(/[0-9]{4}[\-\/][0-9]{2}[\-\/][0-9]{2}/g, '[DATE]')
                   .replace(/[A-Z0-9]{10,}/g, '[ID]');
   }
   
   return { json: errorLog };
   ```

4. **Google Drive** (ファイル移動)
   - エラー: `/error`フォルダへ
   - 成功: `/processed`フォルダへ

5. **Email/Slack** (通知)
   - エラー時: 管理者に通知
   - 日次: 処理統計レポート

### 期待される出力
```json
{
  "notificationType": "error",
  "timestamp": "2024-01-20T10:36:00Z",
  "summary": "OCR処理でエラーが発生しました",
  "details": {
    "fileName": "facesheet_001.pdf",
    "errorStep": "ocr_processing",
    "action": "ファイルをerrorフォルダに移動しました"
  }
}
```

---

## 🔗 統合テスト計画

### Phase 1: 個別テスト（各WF単体）
- 各ワークフローを独立してテスト
- モックデータで入出力を確認

### Phase 2: 連携テスト（2つずつ）
- WF1→WF2
- WF2→WF3
- WF3→WF4
- 各種→WF5

### Phase 3: 全体統合テスト
- 実際のPDFファイルで全工程をテスト
- エラーケースの確認
- パフォーマンス測定

### Phase 4: 本番移行
- バックアップ設定
- 監視設定
- 運用手順書作成