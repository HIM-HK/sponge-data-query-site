import { defineConfig, type ProxyOptions } from 'vite';

const proxy: Record<string, ProxyOptions> = {
  '/api/bilibili': {
    target: 'https://uapis.cn',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/bilibili/, '/api/v1/social/bilibili'),
  },
  '/api/weather': {
    target: 'https://uapis.cn',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/weather/, '/api/v1/misc/weather'),
  },
  '/api/movie': {
    target: 'https://uapis.cn',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/movie/, '/api/v1/misc/movie-box-office'),
  },
  '/api/translate': {
    target: 'https://uapis.cn',
    changeOrigin: true,
    configure: (proxyServer) => {
      proxyServer.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'));
    },
    rewrite: (path: string) => path.replace(/^\/api\/translate/, '/api/v1/translate/text'),
  },
};

export default defineConfig({
  base: './',
  server: { proxy },
  preview: { proxy },
});
