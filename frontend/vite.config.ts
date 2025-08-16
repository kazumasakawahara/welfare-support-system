import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';
import { fileURLToPath, URL } from 'node:url';
// import { visualizer } from 'rollup-plugin-visualizer';
import { splitVendorChunkPlugin } from 'vite';
// import { compression } from 'vite-plugin-compression';
// import { createHtmlPlugin } from 'vite-plugin-html';
// import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react({
      // React最適化設定
      babel: {
        plugins: [
          // 本番環境でのReact DevTools削除
          process.env.NODE_ENV === 'production' && ['babel-plugin-react-remove-properties', { properties: ['data-testid'] }]
        ].filter(Boolean)
      }
    }),
    splitVendorChunkPlugin()
    
    // 最適化プラグインは一時的に無効化
    // HTML最適化、圧縮、PWA、バンドル分析は後で追加
  ].filter(Boolean),
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    // 本番ビルド最適化
    target: 'es2020',
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true, // console.log削除
        drop_debugger: true, // debugger削除
        pure_funcs: ['console.log', 'console.info', 'console.debug'], // 特定の関数削除
      },
      mangle: {
        safari10: true, // Safari 10対応
      },
    },
    rollupOptions: {
      output: {
        // チャンク分割最適化
        manualChunks: (id) => {
          // Node modules chunking strategy
          if (id.includes('node_modules')) {
            // React ecosystem
            if (id.includes('react') || id.includes('react-dom')) {
              return 'react-vendor';
            }
            
            // Material-UI ecosystem
            if (id.includes('@mui') || id.includes('@emotion')) {
              return 'mui-vendor';
            }
            
            // Chart and visualization libraries
            if (id.includes('chart.js') || id.includes('d3') || id.includes('react-chartjs-2')) {
              return 'chart-vendor';
            }
            
            // Form handling libraries
            if (id.includes('react-hook-form') || id.includes('yup') || id.includes('@hookform')) {
              return 'form-vendor';
            }
            
            // Routing libraries
            if (id.includes('react-router')) {
              return 'router-vendor';
            }
            
            // HTTP and state management
            if (id.includes('axios') || id.includes('@tanstack/react-query')) {
              return 'http-vendor';
            }
            
            // Date and utility libraries
            if (id.includes('date-fns') || id.includes('lodash')) {
              return 'utils-vendor';
            }
            
            // Large individual libraries
            if (id.includes('html2canvas') || id.includes('jspdf')) {
              return 'pdf-vendor';
            }
            
            // All other node_modules
            return 'vendor';
          }
          
          // Application code chunking
          if (id.includes('src/components')) {
            return 'components';
          }
          
          if (id.includes('src/pages')) {
            return 'pages';
          }
          
          if (id.includes('src/services') || id.includes('src/api')) {
            return 'services';
          }
          
          if (id.includes('src/utils') || id.includes('src/hooks')) {
            return 'utils';
          }
        },
        // ファイル名最適化
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId ? chunkInfo.facadeModuleId.split('/').pop() : 'chunk';
          return `js/${facadeModuleId}-[hash].js`;
        },
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name?.split('.') || [];
          const ext = info[info.length - 1];
          if (/png|jpe?g|svg|gif|tiff|bmp|ico/i.test(ext)) {
            return `img/[name]-[hash][extname]`;
          }
          if (/css/i.test(ext)) {
            return `css/[name]-[hash][extname]`;
          }
          return `assets/[name]-[hash][extname]`;
        },
      },
      // 外部依存関係の最適化
      external: (id) => {
        // CDNから読み込む場合の設定例
        return false;
      },
    },
    // チャンクサイズ警告の閾値
    chunkSizeWarningLimit: 800, // Stricter limit for better performance
    // ソースマップ設定
    sourcemap: process.env.NODE_ENV === 'development',
    // CSS最適化
    cssCodeSplit: true,
    // アセット最適化
    assetsInlineLimit: 4096, // 4KB以下はインライン化
  },
  optimizeDeps: {
    // 依存関係の事前バンドル最適化
    include: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      '@mui/material',
      '@mui/icons-material',
      '@mui/material/styles',
      '@mui/material/colors',
      'react-router-dom',
      'axios',
      '@tanstack/react-query',
      'date-fns',
      'chart.js',
      'react-chartjs-2',
      '@emotion/react',
      '@emotion/styled',
      'react-hook-form',
      'yup',
    ],
    exclude: [
      // 大きなライブラリで必要に応じて除外
      'html2canvas', // 動的インポートで読み込む
      'jspdf', // 動的インポートで読み込む
    ],
    // 事前バンドル強制実行
    force: process.env.NODE_ENV === 'development',
  },
  // CSS最適化
  css: {
    devSourcemap: process.env.NODE_ENV === 'development',
    preprocessorOptions: {
      scss: {
        // SCSS最適化設定
        outputStyle: 'compressed',
      },
    },
  },
  // 実験的機能
  experimental: {
    renderBuiltUrl(filename, { hostType }) {
      // CDN使用時のURL生成
      if (process.env.CDN_URL && hostType === 'js') {
        return `${process.env.CDN_URL}/${filename}`;
      }
      return { relative: true };
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
});