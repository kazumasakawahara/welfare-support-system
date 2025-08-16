#!/usr/bin/env node

/**
 * 包括的なフロントエンドテストランナー
 * 
 * このスクリプトは以下のテストを順次実行します：
 * 1. 単体テスト（コンポーネントテスト）
 * 2. E2Eテスト（ユーザーワークフロー）
 * 3. アクセシビリティテスト
 * 4. パフォーマンステスト
 * 5. ブラウザ互換性テスト
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// カラー出力用の定数
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

// ログ出力関数
const log = {
  info: (msg) => console.log(`${colors.blue}ℹ${colors.reset} ${msg}`),
  success: (msg) => console.log(`${colors.green}✓${colors.reset} ${msg}`),
  warning: (msg) => console.log(`${colors.yellow}⚠${colors.reset} ${msg}`),
  error: (msg) => console.log(`${colors.red}✗${colors.reset} ${msg}`),
  header: (msg) => console.log(`\n${colors.bright}${colors.cyan}${msg}${colors.reset}\n`)
};

// テスト結果を格納する配列
const testResults = [];

// テスト実行関数
function runTest(name, command, description) {
  log.header(`${name}: ${description}`);
  
  try {
    const startTime = Date.now();
    execSync(command, { stdio: 'inherit', cwd: process.cwd() });
    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);
    
    log.success(`${name} 完了 (${duration}秒)`);
    testResults.push({ name, status: 'PASS', duration });
    return true;
  } catch (error) {
    log.error(`${name} 失敗`);
    testResults.push({ name, status: 'FAIL', duration: 0 });
    return false;
  }
}

// メイン実行関数
async function main() {
  const startTime = Date.now();
  
  log.header('🧪 フロントエンドテストスイート開始');
  
  // 引数の解析
  const args = process.argv.slice(2);
  const skipE2E = args.includes('--skip-e2e');
  const skipPerformance = args.includes('--skip-performance');
  const skipBrowser = args.includes('--skip-browser');
  const coverage = args.includes('--coverage');
  const watch = args.includes('--watch');
  
  if (watch) {
    log.info('ウォッチモードで実行します');
    execSync('npm run test:watch', { stdio: 'inherit' });
    return;
  }

  // 1. 型チェック
  log.header('📝 TypeScript型チェック');
  if (!runTest('型チェック', 'npm run type-check', 'TypeScriptの型エラーをチェック')) {
    log.error('型チェックに失敗しました。テストを中断します。');
    process.exit(1);
  }

  // 2. リンティング
  log.header('🔍 ESLintチェック');
  if (!runTest('リンティング', 'npm run lint', 'コード品質とスタイルをチェック')) {
    log.warning('リンティングエラーがありますが、テストを続行します。');
  }

  // 3. 単体テスト
  const unitTestCommand = coverage ? 'npm run test:coverage' : 'npm run test:unit';
  if (!runTest('単体テスト', unitTestCommand, 'コンポーネントとユーティリティの単体テスト')) {
    log.error('単体テストに失敗しました。');
  }

  // 4. アクセシビリティテスト
  if (!runTest('アクセシビリティテスト', 'npm run test:accessibility', 'WCAG準拠とキーボードナビゲーションテスト')) {
    log.error('アクセシビリティテストに失敗しました。');
  }

  // 5. E2Eテスト（オプション）
  if (!skipE2E) {
    if (!runTest('E2Eテスト', 'npm run test:e2e', 'ユーザーワークフローの統合テスト')) {
      log.error('E2Eテストに失敗しました。');
    }
  } else {
    log.warning('E2Eテストをスキップしました。');
  }

  // 6. パフォーマンステスト（オプション）
  if (!skipPerformance) {
    if (!runTest('パフォーマンステスト', 'npm run test:performance', 'レンダリング性能とメモリ使用量テスト')) {
      log.error('パフォーマンステストに失敗しました。');
    }
  } else {
    log.warning('パフォーマンステストをスキップしました。');
  }

  // 7. ブラウザ互換性テスト（オプション）
  if (!skipBrowser) {
    if (!runTest('ブラウザ互換性テスト', 'npm run test:browser', '複数ブラウザでの動作確認')) {
      log.error('ブラウザ互換性テストに失敗しました。');
    }
  } else {
    log.warning('ブラウザ互換性テストをスキップしました。');
  }

  // 結果サマリー
  const endTime = Date.now();
  const totalDuration = ((endTime - startTime) / 1000).toFixed(2);
  
  log.header('📊 テスト結果サマリー');
  
  const passedTests = testResults.filter(r => r.status === 'PASS').length;
  const failedTests = testResults.filter(r => r.status === 'FAIL').length;
  
  console.log(`総実行時間: ${totalDuration}秒`);
  console.log(`成功: ${colors.green}${passedTests}${colors.reset}`);
  console.log(`失敗: ${colors.red}${failedTests}${colors.reset}`);
  console.log();
  
  testResults.forEach(result => {
    const status = result.status === 'PASS' 
      ? `${colors.green}PASS${colors.reset}` 
      : `${colors.red}FAIL${colors.reset}`;
    const duration = result.duration > 0 ? ` (${result.duration}秒)` : '';
    console.log(`  ${status} ${result.name}${duration}`);
  });

  // カバレッジレポートの場所を表示
  if (coverage && fs.existsSync('./coverage/index.html')) {
    log.info(`カバレッジレポート: ${path.resolve('./coverage/index.html')}`);
  }

  // JUnitレポートの場所を表示
  if (fs.existsSync('./coverage/junit.xml')) {
    log.info(`JUnitレポート: ${path.resolve('./coverage/junit.xml')}`);
  }

  // 終了コード
  if (failedTests > 0) {
    log.error(`${failedTests}個のテストが失敗しました。`);
    process.exit(1);
  } else {
    log.success('すべてのテストが成功しました！');
    process.exit(0);
  }
}

// エラーハンドリング
process.on('uncaughtException', (error) => {
  log.error(`予期しないエラー: ${error.message}`);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  log.error(`未処理のPromise拒否: ${reason}`);
  process.exit(1);
});

// Ctrl+Cでの中断処理
process.on('SIGINT', () => {
  log.warning('\nテストが中断されました。');
  process.exit(130);
});

// ヘルプ表示
if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`
${colors.bright}フロントエンドテストランナー${colors.reset}

使用方法:
  node scripts/test-runner.js [オプション]

オプション:
  --coverage          カバレッジレポートを生成
  --skip-e2e          E2Eテストをスキップ
  --skip-performance  パフォーマンステストをスキップ
  --skip-browser      ブラウザ互換性テストをスキップ
  --watch             ウォッチモードで実行
  --help, -h          このヘルプを表示

例:
  node scripts/test-runner.js --coverage
  node scripts/test-runner.js --skip-e2e --skip-performance
  node scripts/test-runner.js --watch
`);
  process.exit(0);
}

// メイン実行
main().catch(error => {
  log.error(`実行エラー: ${error.message}`);
  process.exit(1);
});