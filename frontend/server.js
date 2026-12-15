// 智慧阿罵 — 前端伺服器（Express）
// 1. 提供 public/ 裡的網頁
// 2. 把 /api/* 轉送（proxy）到後端，瀏覽器只要連前端一個網址，也不會有 CORS 問題

import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProxyMiddleware } from 'http-proxy-middleware';

const PORT = Number(process.env.FRONTEND_PORT) || 3187;
const BACKEND_URL = process.env.BACKEND_URL || `http://127.0.0.1:${process.env.BACKEND_PORT || 3188}`;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

app.use(
  '/api',
  createProxyMiddleware({
    target: `${BACKEND_URL}/api`, // Express 掛載在 /api 時會把前綴拿掉，所以這裡補回來
    changeOrigin: true,
  }),
);

app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`[frontend] 智慧阿罵佇 http://localhost:${PORT}（API → ${BACKEND_URL}）`);
});
