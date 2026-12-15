# 智慧阿罵 👵

有啥物代誌，問阿媽就著矣！

用華語問問題，AI 阿媽用**台灣台語漢字（台文漢字）**回答你。
後端用 Google Gemini API，前後端都是 Node.js，用 pm2 管理。

## 功能
- 💬 多輪對話：阿媽會記得前面聊過的內容
- ⚡ 串流回答：阿媽一字一字講出來，講話時喙會動
- 🈶 可切換「華語翻譯」與「台羅拼音」
- 👵 手繪 SVG 阿媽：燙頭毛、老花目鏡、花仔衫、葵扇，會眨目、會想代誌
- 😊 阿媽會變面：模型在回答開頭加表情標籤（〔歡喜〕〔操煩〕〔受氣〕〔著驚〕〔疼惜〕〔普通〕），前端照標籤換目眉、目睭、喙、特效佮全身動作；點阿媽會使輪流看表情
- 🇹🇼 台灣風介面：花磚地板、老招牌、撕日曆、茄芷袋紅白藍、春聯紅紙按鈕、印仔送出鈕
- 🧪 沒有 API key 時自動進入示範模式，可以先看畫面

## 架構

```
瀏覽器 ──▶ ama-frontend (Express, :3000) ──/api 轉送──▶ ama-backend (Express, :3001) ──▶ Gemini API
            提供網頁 public/                                 組提示詞、串流回答
```

```
smart-ama/
├── backend/
│   ├── server.js        # API：POST /api/chat（串流）、GET /api/health
│   └── prompt.js        # 阿媽的系統提示詞 + 台文用字對照表
├── frontend/
│   ├── server.js        # 靜態網頁 + /api proxy
│   └── public/          # index.html / style.css / app.js / tile.svg
├── ecosystem.config.cjs # pm2 設定
├── .env.example         # 環境變數範本
└── LICENSE
```

## 開始使用

需要 Node.js 20 以上。

```bash
npm install
cp .env.example .env      # 填入 GEMINI_API_KEY
npm install -g pm2        # 若尚未安裝
pm2 start ecosystem.config.cjs
```

打開 http://localhost:3000

### 常用 pm2 指令
```bash
pm2 status                                   # 看狀態
pm2 logs                                     # 看 log
pm2 restart ecosystem.config.cjs             # 重新啟動
pm2 start ecosystem.config.cjs --env production
pm2 stop ecosystem.config.cjs
pm2 save && pm2 startup                      # 開機自動啟動
```

### 不用 pm2，直接跑
```bash
npm run backend    # 一個終端機
npm run frontend   # 另一個終端機
```

## API

`POST /api/chat`

```json
{
  "message": "阿媽，今天晚餐吃什麼？",
  "history": [{ "role": "user", "text": "..." }, { "role": "ama", "text": "..." }],
  "showTranslation": false,
  "showTailo": false
}
```

回應為 `text/plain` 串流。錯誤時回 JSON `{ "error": "..." }`。

## 調整阿媽
- 修改個性、規則：`backend/prompt.js` 的 `buildSystemPrompt()`
- 模型常寫錯的台文字：補進 `WORD_TABLE`
- 新增表情：`backend/prompt.js` 的 `FACE_TAGS`、`frontend/public/app.js` 的 `FACES`，再佇 `style.css` 加 `body[data-face="…"]` 的樣式

## 跟課堂範例比，做了哪些改變
1. 換語言模型：改用 Gemini API（免費額度）
2. 修改提示詞做應用：阿媽角色 + 台文用字對照表 + few-shot 範例
3. 調整參數：temperature 0.8，讓聊天自然
4. 多輪對話：前端保存對話紀錄，每次送給後端
5. 串流輸出：回答一字一字出現
6. 結構化輸出：要求模型輸出表情標籤，程式解析後驅動阿媽的表情
7. 互動網頁介面 + 前後端分離 + pm2 部署

## 注意
- AI 的台文用字毋一定百分之百正確，請參考[教育部《臺灣台語常用詞辭典》](https://sutian.moe.edu.tw)。
- `.env` 裡的 API key 毋通上傳到 git。
