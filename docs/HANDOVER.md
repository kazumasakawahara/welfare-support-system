# HANDOVER.md - 福祉支援システム実装引き継ぎ

## プロジェクト概要
認知症高齢者・知的/精神障害者のフェイスシートをOCRで読み取り、Neo4jで関係性を管理するシステム

## 技術選定（確定）
- ワークフロー: n8n
- OCR: Mistral AI Vision API  
- データベース: Neo4j Graph Database
- ファイル管理: Google Drive

## 実装方針（確定）
**5つの独立したワークフローに分割して実装**
1. WF1: ファイル監視・取得
2. WF2: OCR処理
3. WF3: データ抽出・検証
4. WF4: Neo4j保存
5. WF5: エラー処理・通知

## 重要な決定事項
1. **プライバシー保護**
   - 個人情報は完全に匿名化
   - 氏名、住所、手帳番号等は保存しない
   - 匿名ID形式: `USER_{timestamp}_{random}`

2. **データモデル**
   - User（利用者）
   - DisabilityCategory（障害区分）
   - Certificate（手帳）
   - SupportOrganization（支援機関）
   - LifeEvent（生活歴）

3. **フォルダ構造**
   ```
   Google Drive:
   /AI-Managed-Sheets/welfare-support/
     ├── input/      # 新規PDF
     ├── processed/  # 処理済み
     └── error/      # エラー
   
   ローカル:
   ~/AI-Workspace/welfare-support-system/
   ```

## 次のステップ
WF1（ファイル監視・取得）の実装から開始

## 参照ドキュメント
- CLAUDE.md: プロジェクト全体の制約と規約
- PLANNING.md: 実装計画とフェーズ
- TASK.md: 具体的な実装タスク
- workflow-division.md: 各WFの詳細設計