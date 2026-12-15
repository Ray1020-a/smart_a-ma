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
瀏覽器 ──▶ ama-frontend (Express, :3187) ──/api 轉送──▶ ama-backend (Express, :3188) ──▶ Gemini API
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
├── docs/images/         # README 用的圖片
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
npm run build             # （可省略）只檢查語法，本專案免編譯
pm2 start ecosystem.config.cjs
```

打開 http://localhost:3187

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

## 從基礎 API 做了哪些改變

### 起點：最基礎的 API 呼叫

![2022 vs 2026 判斷奇偶數](docs/images/basic-api-meme.png)

上面這張梗圖就是「最基礎的 LLM API 用法」：把問題丟出去，拿到一串文字回來，就結束了。
沒有角色、沒有記憶、沒有格式，回答要等全部生完才看得到，出錯也沒有處理。

智慧阿罵就是從這種最簡單的呼叫出發，一步一步加上下面這些改變：

| # | 改變 | 基礎 API 呼叫 | 智慧阿罵 | 程式位置 |
|---|------|--------------|---------|---------|
| 1 | **換語言模型** | 範例 API | Google Gemini（`@google/genai`，有免費額度），模型可用 `GEMINI_MODEL` 切換 | `backend/server.js` |
| 2 | **系統提示詞（角色設定）** | 只有一句 user 訊息 | `systemInstruction` 設定 70 幾歲台灣阿媽的個性、口氣、價值觀 | `backend/prompt.js` `buildSystemPrompt()` |
| 3 | **台文用字對照表** | 模型自由發揮，台文字常寫錯 | `WORD_TABLE` 依教育部辭典推薦用字，塞進提示詞（不要→毋通、在→佇……） | `backend/prompt.js` `WORD_TABLE` |
| 4 | **Few-shot 範例** | 無 | 提示詞內附問答範例，讓模型學阿媽講話的樣子 | `backend/prompt.js` |
| 5 | **調整參數** | 預設值 | `temperature: 0.8`，聊天比較自然、有變化 | `backend/server.js` |
| 6 | **多輪對話** | 每次都是新對話 | 前端保存對話紀錄，後端轉成 Gemini `contents` 格式（`ama`→`model`），最多帶 20 則控制 token | `backend/server.js` |
| 7 | **串流輸出** | 等整段生完才回傳 | `generateContentStream` 一塊一塊寫回瀏覽器，阿媽一字一字講，喙會動 | `backend/server.js`、`frontend/public/app.js` |
| 8 | **結構化輸出** | 純文字 | 要求回答開頭加表情標籤〔歡喜〕〔操煩〕〔受氣〕〔著驚〕〔疼惜〕〔普通〕，前端解析後換阿媽的表情與動作 | `FACE_TAGS`、`app.js` `FACES` |
| 9 | **可切換的輸出選項** | 無 | 「華語翻譯」「台羅拼音」開關，依選項動態組提示詞 | `buildSystemPrompt({ showTranslation, showTailo })` |
| 10 | **輸入驗證與防護** | 無 | 檢查空訊息、單則上限 500 字、歷史訊息每則截 2000 字、request body 上限 64kb | `backend/server.js` |
| 11 | **錯誤處理** | 直接噴錯 | 額度用完（429）、模型錯誤都用阿媽的口氣回覆；串流中斷也會補一句 | `backend/server.js` |
| 12 | **示範模式** | 沒 key 就不能跑 | 沒有 `GEMINI_API_KEY` 時自動模擬串流回答，先看畫面 | `mockReply()` |
| 13 | **API key 安全** | key 寫在程式碼裡（像圖中的 `API_KEY`） | key 放 `.env`，只在後端使用、不會傳到瀏覽器；`.gitignore` 排除 `.env` | `.env.example` |
| 14 | **介面與部署** | 只有一個函式 | 互動網頁、手繪 SVG 阿媽、前後端分離（前端 proxy `/api`）、pm2 管理 | `frontend/`、`ecosystem.config.cjs` |

## 注意
- AI 的台文用字毋一定百分之百正確，請參考[教育部《臺灣台語常用詞辭典》](https://sutian.moe.edu.tw)。
- `.env` 裡的 API key 毋通上傳到 git。
