// 智慧阿罵 — 後端 API（Express + Gemini API）
// POST /api/chat  → 用串流（streaming）方式回傳阿媽的回答
// GET  /api/health → 健康檢查

import 'dotenv/config';
import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { buildSystemPrompt, FACE_TAGS } from './prompt.js';

const PORT = Number(process.env.BACKEND_PORT) || 3001;
const MODEL = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
const API_KEY = process.env.GEMINI_API_KEY;

const MAX_MESSAGE_LEN = 500; // 單則問題長度上限
const MAX_HISTORY = 20;      // 最多帶幾則歷史訊息（控制 token 用量）

// 沒有 API key 時進入「示範模式」，方便先開發畫面
const ai = API_KEY ? new GoogleGenAI({ apiKey: API_KEY }) : null;

const app = express();
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, model: MODEL, mock: !ai });
});

app.post('/api/chat', async (req, res) => {
  const { message, history = [], showTranslation = false, showTailo = false } = req.body ?? {};

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: '乖孫，你欲問啥物？' });
  }
  if (message.length > MAX_MESSAGE_LEN) {
    return res.status(400).json({ error: `傷長矣啦，阿媽看袂了（上濟 ${MAX_MESSAGE_LEN} 字）` });
  }

  // 前端的 history：[{ role: 'user' | 'ama', text }] → 轉成 Gemini 的 contents 格式
  const contents = (Array.isArray(history) ? history : [])
    .filter((h) => h && typeof h.text === 'string' && (h.role === 'user' || h.role === 'ama'))
    .slice(-MAX_HISTORY)
    .map((h) => ({ role: h.role === 'ama' ? 'model' : 'user', parts: [{ text: h.text.slice(0, 2000) }] }));
  // Gemini 的對話要從 user 開始
  while (contents.length && contents[0].role !== 'user') contents.shift();
  contents.push({ role: 'user', parts: [{ text: message.trim() }] });

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('X-Accel-Buffering', 'no'); // 讓 nginx 不要緩衝串流

  if (!ai) return mockReply(res, { showTranslation });

  try {
    const stream = await ai.models.generateContentStream({
      model: MODEL,
      contents,
      config: {
        systemInstruction: buildSystemPrompt({ showTranslation, showTailo }),
        temperature: 0.8, // 聊天要自然、有變化
      },
    });
    for await (const chunk of stream) {
      if (chunk.text) res.write(chunk.text);
    }
    res.end();
  } catch (err) {
    console.error('[gemini]', err?.status ?? '', err?.message ?? err);
    const quota = err?.status === 429;
    const msg = quota
      ? '阿媽今仔日講傷濟話矣（免費額度用完），等一下才閣來揣阿媽。'
      : '阿媽頭殼霧霧，聽無清楚，你閣問一擺好無？';
    if (!res.headersSent) res.status(quota ? 429 : 502).json({ error: msg });
    else res.end(`\n\n（${msg}）`);
  }
});

// 示範模式：一字一字吐出固定回答，模擬串流效果
async function mockReply(res, { showTranslation }) {
  // 隨機揀一个表情，方便測試阿媽的面
  const face = FACE_TAGS[Math.floor(Math.random() * FACE_TAGS.length)];
  let text = `〔${face}〕` + '乖孫，阿媽這馬咧示範模式，猶未接著 Gemini 啦！你先去 .env 共 GEMINI_API_KEY 囥好，阿媽才有法度佮你開講。';
  if (showTranslation) text += '\n\n（華語：乖孫，阿媽現在是示範模式，還沒接上 Gemini！你先去 .env 把 GEMINI_API_KEY 放好，阿媽才能跟你聊天。）';
  for (const ch of text) {
    res.write(ch);
    await new Promise((r) => setTimeout(r, 25));
  }
  res.end();
}

app.listen(PORT, () => {
  console.log(`[backend] 阿媽 API 佇 http://localhost:${PORT}（模型：${MODEL}${ai ? '' : '，示範模式'}）`);
});
