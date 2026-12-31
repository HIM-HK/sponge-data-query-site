import { defineConfig } from 'vite';

const bilibiliProxy = {
  '/api/bilibili': {
    target: 'https://uapis.cn',
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api\/bilibili/, '/api/v1/social/bilibili'),
  },
};

export default defineConfig({
  base: './',
  server: { proxy: bilibiliProxy },
  preview: { proxy: bilibiliProxy },
});