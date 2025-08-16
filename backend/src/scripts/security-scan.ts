#!/usr/bin/env ts-node

/**
 * セキュリティ脆弱性スキャンスクリプト
 * 
 * このスクリプトは以下のセキュリティチェックを実行します：
 * 1. 依存関係の脆弱性チェック
 * 2. 設定ファイルのセキュリティチェック
 * 3. コードの静的解析
 * 4. 環境変数の検証
 * 5. データベース設定の検証
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { logger } from '../utils/logger';
import { validateSecurityConfig } from '../config/security';

interface SecurityIssue {
  severity: 'low' | 'medium' | 'high' | 'critical';
  category: string;
  description: string;
  recommendation: string;
  file?: string;
  line?: number;
}

class SecurityScanner {
  private issues: SecurityIssue[] = [];
  private projectRoot: string;

  constructor() {
    this.projectRoot = path.resolve(__dirname, '../../');
  }

  /**
   * セキュリティスキャンを実行
   */
  async runScan(): Promise<void> {
    console.log('🔍 セキュリティスキャンを開始します...\n');

    try {
      await this.checkDependencyVulnerabilities();
      await this.checkEnvironmentConfiguration();
      await this.checkFilePermissions();
      await this.checkCodePatterns();
      await this.checkDatabaseConfiguration();
      await this.checkSecurityHeaders();
      await this.generateReport();
    } catch (error) {
      logger.error('Security scan failed', { error });
      console.error('❌ セキュリティスキャンでエラーが発生しました:', error);
      process.exit(1);
    }
  }

  /**
   * 依存関係の脆弱性チェック
   */
  private async checkDependencyVulnerabilities(): Promise<void> {
    console.log('📦 依存関係の脆弱性をチェック中...');

    try {
      // npm audit を実行
      const auditResult = execSync('npm audit --json', { 
        cwd: this.projectRoot,
        encoding: 'utf8'
      });

      const audit = JSON.parse(auditResult);
      
      if (audit.vulnerabilities) {
        Object.entries(audit.vulnerabilities).forEach(([pkg, vuln]: [string, any]) => {
          if (vuln.severity === 'high' || vuln.severity === 'critical') {
            this.addIssue({
              severity: vuln.severity,
              category: 'dependency',
              description: `パッケージ ${pkg} に${vuln.severity}レベルの脆弱性が発見されました`,
              recommendation: `npm audit fix を実行するか、パッケージを更新してください`,
              file: 'package.json'
            });
          }
        });
      }

      console.log('✅ 依存関係チェック完了');
    } catch (error) {
      // npm audit は脆弱性が見つかった場合に非ゼロで終了するため、エラーを処理
      if (error instanceof Error && 'stdout' in error) {
        try {
          const audit = JSON.parse((error as any).stdout);
          if (audit.metadata?.vulnerabilities) {
            const { high = 0, critical = 0 } = audit.metadata.vulnerabilities;
            if (high > 0 || critical > 0) {
              this.addIssue({
                severity: critical > 0 ? 'critical' : 'high',
                category: 'dependency',
                description: `${critical}個のcritical、${high}個のhighレベルの脆弱性が発見されました`,
                recommendation: 'npm audit fix を実行して脆弱性を修正してください',
                file: 'package.json'
              });
            }
          }
        } catch (parseError) {
          console.warn('⚠️  npm audit の結果を解析できませんでした');
        }
      }
    }
  }

  /**
   * 環境設定のチェック
   */
  private async checkEnvironmentConfiguration(): Promise<void> {
    console.log('⚙️  環境設定をチェック中...');

    // .env ファイルの存在チェック
    const envPath = path.join(this.projectRoot, '.env');
    if (!fs.existsSync(envPath)) {
      this.addIssue({
        severity: 'high',
        category: 'configuration',
        description: '.env ファイルが存在しません',
        recommendation: '.env.example をコピーして .env ファイルを作成してください',
        file: '.env'
      });
    } else {
      // .env ファイルの内容チェック
      const envContent = fs.readFileSync(envPath, 'utf8');
      
      // デフォルトのシークレットキーチェック
      if (envContent.includes('your-super-secret-jwt-key-change-in-production')) {
        this.addIssue({
          severity: 'critical',
          category: 'configuration',
          description: 'デフォルトのJWT_SECRETが使用されています',
          recommendation: '強力でユニークなJWT_SECRETを設定してください',
          file: '.env'
        });
      }

      if (envContent.includes('password123')) {
        this.addIssue({
          severity: 'high',
          category: 'configuration',
          description: 'デフォルトのデータベースパスワードが使用されています',
          recommendation: '強力でユニークなパスワードを設定してください',
          file: '.env'
        });
      }

      // HTTPS設定チェック
      if (process.env.NODE_ENV === 'production' && !envContent.includes('HTTPS_ENABLED=true')) {
        this.addIssue({
          severity: 'high',
          category: 'configuration',
          description: '本番環境でHTTPSが有効になっていません',
          recommendation: 'HTTPS_ENABLED=true を設定してください',
          file: '.env'
        });
      }
    }

    // セキュリティ設定の検証
    const securityValidation = validateSecurityConfig();
    if (!securityValidation.isValid) {
      securityValidation.errors.forEach(error => {
        this.addIssue({
          severity: 'high',
          category: 'configuration',
          description: error,
          recommendation: '環境変数を適切に設定してください',
          file: '.env'
        });
      });
    }

    console.log('✅ 環境設定チェック完了');
  }

  /**
   * ファイル権限のチェック
   */
  private async checkFilePermissions(): Promise<void> {
    console.log('🔒 ファイル権限をチェック中...');

    const sensitiveFiles = ['.env', 'prisma/schema.prisma', 'src/config/'];
    
    for (const file of sensitiveFiles) {
      const filePath = path.join(this.projectRoot, file);
      
      if (fs.existsSync(filePath)) {
        try {
          const stats = fs.statSync(filePath);
          const mode = stats.mode & parseInt('777', 8);
          
          // 他のユーザーに読み取り権限がある場合は警告
          if (mode & parseInt('044', 8)) {
            this.addIssue({
              severity: 'medium',
              category: 'file_permissions',
              description: `${file} が他のユーザーから読み取り可能です`,
              recommendation: `chmod 600 ${file} を実行してファイル権限を制限してください`,
              file
            });
          }
        } catch (error) {
          // Windows環境では権限チェックをスキップ
          if (process.platform !== 'win32') {
            console.warn(`⚠️  ${file} の権限チェックに失敗しました:`, error);
          }
        }
      }
    }

    console.log('✅ ファイル権限チェック完了');
  }

  /**
   * コードパターンのチェック
   */
  private async checkCodePatterns(): Promise<void> {
    console.log('🔍 コードパターンをチェック中...');

    const srcDir = path.join(this.projectRoot, 'src');
    await this.scanDirectory(srcDir);

    console.log('✅ コードパターンチェック完了');
  }

  /**
   * ディレクトリを再帰的にスキャン
   */
  private async scanDirectory(dir: string): Promise<void> {
    const files = fs.readdirSync(dir);

    for (const file of files) {
      const filePath = path.join(dir, file);
      const stat = fs.statSync(filePath);

      if (stat.isDirectory()) {
        await this.scanDirectory(filePath);
      } else if (file.endsWith('.ts') || file.endsWith('.js')) {
        await this.scanFile(filePath);
      }
    }
  }

  /**
   * ファイルをスキャン
   */
  private async scanFile(filePath: string): Promise<void> {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');

    lines.forEach((line, index) => {
      const lineNumber = index + 1;

      // 危険なパターンをチェック
      const dangerousPatterns = [
        {
          pattern: /eval\s*\(/,
          severity: 'high' as const,
          description: 'eval() の使用が検出されました',
          recommendation: 'eval() の使用を避け、より安全な代替手段を使用してください'
        },
        {
          pattern: /innerHTML\s*=/,
          severity: 'medium' as const,
          description: 'innerHTML の使用が検出されました',
          recommendation: 'XSS攻撃を防ぐため、textContent や安全なDOM操作を使用してください'
        },
        {
          pattern: /document\.write\s*\(/,
          severity: 'medium' as const,
          description: 'document.write() の使用が検出されました',
          recommendation: 'より安全なDOM操作方法を使用してください'
        },
        {
          pattern: /console\.log\s*\(/,
          severity: 'low' as const,
          description: 'console.log() が本番コードに残っています',
          recommendation: '本番環境では適切なログライブラリを使用してください'
        },
        {
          pattern: /password.*=.*['"][^'"]*['"]/i,
          severity: 'critical' as const,
          description: 'ハードコードされたパスワードの可能性があります',
          recommendation: 'パスワードは環境変数や設定ファイルから読み込んでください'
        },
        {
          pattern: /api[_-]?key.*=.*['"][^'"]*['"]/i,
          severity: 'high' as const,
          description: 'ハードコードされたAPIキーの可能性があります',
          recommendation: 'APIキーは環境変数から読み込んでください'
        }
      ];

      dangerousPatterns.forEach(({ pattern, severity, description, recommendation }) => {
        if (pattern.test(line)) {
          this.addIssue({
            severity,
            category: 'code_pattern',
            description,
            recommendation,
            file: path.relative(this.projectRoot, filePath),
            line: lineNumber
          });
        }
      });
    });
  }

  /**
   * データベース設定のチェック
   */
  private async checkDatabaseConfiguration(): Promise<void> {
    console.log('🗄️  データベース設定をチェック中...');

    // Prisma スキーマファイルのチェック
    const schemaPath = path.join(this.projectRoot, 'prisma/schema.prisma');
    if (fs.existsSync(schemaPath)) {
      const schemaContent = fs.readFileSync(schemaPath, 'utf8');

      // 本番環境でのデバッグ設定チェック
      if (process.env.NODE_ENV === 'production' && schemaContent.includes('log = ["query"]')) {
        this.addIssue({
          severity: 'medium',
          category: 'database',
          description: '本番環境でデータベースクエリログが有効になっています',
          recommendation: '本番環境ではクエリログを無効にしてください',
          file: 'prisma/schema.prisma'
        });
      }
    }

    // データベース接続設定のチェック
    const databaseUrl = process.env.DATABASE_URL;
    if (databaseUrl) {
      if (databaseUrl.includes('password123') || databaseUrl.includes('admin') || databaseUrl.includes('root')) {
        this.addIssue({
          severity: 'high',
          category: 'database',
          description: '弱いデータベースパスワードが使用されています',
          recommendation: '強力でユニークなデータベースパスワードを設定してください',
          file: '.env'
        });
      }

      if (!databaseUrl.includes('sslmode=require') && process.env.NODE_ENV === 'production') {
        this.addIssue({
          severity: 'medium',
          category: 'database',
          description: '本番環境でデータベース接続にSSLが使用されていません',
          recommendation: 'データベース接続にSSLを使用してください',
          file: '.env'
        });
      }
    }

    console.log('✅ データベース設定チェック完了');
  }

  /**
   * セキュリティヘッダーのチェック
   */
  private async checkSecurityHeaders(): Promise<void> {
    console.log('🛡️  セキュリティヘッダーをチェック中...');

    // index.ts ファイルでセキュリティヘッダーの設定をチェック
    const indexPath = path.join(this.projectRoot, 'src/index.ts');
    if (fs.existsSync(indexPath)) {
      const indexContent = fs.readFileSync(indexPath, 'utf8');

      const requiredHeaders = [
        'helmet',
        'X-Content-Type-Options',
        'X-Frame-Options',
        'X-XSS-Protection',
        'Strict-Transport-Security'
      ];

      requiredHeaders.forEach(header => {
        if (!indexContent.includes(header)) {
          this.addIssue({
            severity: 'medium',
            category: 'security_headers',
            description: `セキュリティヘッダー ${header} が設定されていません`,
            recommendation: `${header} ヘッダーを設定してください`,
            file: 'src/index.ts'
          });
        }
      });
    }

    console.log('✅ セキュリティヘッダーチェック完了');
  }

  /**
   * 問題を追加
   */
  private addIssue(issue: SecurityIssue): void {
    this.issues.push(issue);
  }

  /**
   * レポートを生成
   */
  private async generateReport(): Promise<void> {
    console.log('\n📊 セキュリティスキャン結果レポート');
    console.log('='.repeat(50));

    if (this.issues.length === 0) {
      console.log('✅ セキュリティ上の問題は見つかりませんでした！');
      return;
    }

    // 重要度別に集計
    const severityCounts = {
      critical: this.issues.filter(i => i.severity === 'critical').length,
      high: this.issues.filter(i => i.severity === 'high').length,
      medium: this.issues.filter(i => i.severity === 'medium').length,
      low: this.issues.filter(i => i.severity === 'low').length
    };

    console.log(`\n📈 問題の概要:`);
    console.log(`🔴 Critical: ${severityCounts.critical}`);
    console.log(`🟠 High: ${severityCounts.high}`);
    console.log(`🟡 Medium: ${severityCounts.medium}`);
    console.log(`🟢 Low: ${severityCounts.low}`);

    // 重要度順にソート
    const sortedIssues = this.issues.sort((a, b) => {
      const severityOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      return severityOrder[b.severity] - severityOrder[a.severity];
    });

    console.log(`\n📋 詳細な問題一覧:`);
    sortedIssues.forEach((issue, index) => {
      const severityIcon = {
        critical: '🔴',
        high: '🟠',
        medium: '🟡',
        low: '🟢'
      }[issue.severity];

      console.log(`\n${index + 1}. ${severityIcon} ${issue.severity.toUpperCase()} - ${issue.category}`);
      console.log(`   📄 ${issue.description}`);
      console.log(`   💡 ${issue.recommendation}`);
      if (issue.file) {
        console.log(`   📁 ファイル: ${issue.file}${issue.line ? `:${issue.line}` : ''}`);
      }
    });

    // JSONレポートファイルを生成
    const reportPath = path.join(this.projectRoot, 'security-report.json');
    const report = {
      timestamp: new Date().toISOString(),
      summary: severityCounts,
      issues: sortedIssues
    };

    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`\n📄 詳細レポートが生成されました: ${reportPath}`);

    // 重要な問題がある場合は終了コード1で終了
    if (severityCounts.critical > 0 || severityCounts.high > 0) {
      console.log('\n❌ 重要なセキュリティ問題が発見されました。修正してください。');
      process.exit(1);
    } else {
      console.log('\n✅ 重要なセキュリティ問題は見つかりませんでした。');
    }
  }
}

// スクリプトが直接実行された場合
if (require.main === module) {
  const scanner = new SecurityScanner();
  scanner.runScan().catch(error => {
    console.error('セキュリティスキャンでエラーが発生しました:', error);
    process.exit(1);
  });
}

export default SecurityScanner;