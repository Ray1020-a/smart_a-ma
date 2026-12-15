// 智慧阿罵 — 前端互動邏輯
(() => {
  const $ = (s) => document.querySelector(s);
  const messagesEl = $('#messages');
  const form = $('#composer');
  const input = $('#input');
  const sendBtn = $('#send');
  const statusEl = $('#ama-status');
  const optTranslation = $('#opt-translation');
  const optTailo = $('#opt-tailo');

  const GREETING = '乖孫，你來矣喔！食飽未？有啥物代誌欲問阿媽，直接講就好。';
  const STATUS = {
    idle: '阿媽咧等你開講',
    thinking: '阿媽咧想……',
    talking: '阿媽咧講話',
  };

  // 表情標籤（台文）→ CSS 用的表情代號
  const FACES = {
    普通: 'normal', 歡喜: 'happy', 操煩: 'worried', 煩惱: 'worried',
    受氣: 'angry', 生氣: 'angry', 著驚: 'surprised', 驚: 'surprised', 疼惜: 'loving',
  };
  const FACE_STATUS = {
    normal: '阿媽咧等你開講', happy: '阿媽足歡喜', worried: '阿媽咧操煩',
    angry: '阿媽受氣矣', surprised: '阿媽著一驚', loving: '阿媽足疼你',
  };
  const FACE_CYCLE = ['normal', 'happy', 'worried', 'angry', 'surprised', 'loving'];

  // 對話紀錄：[{ role: 'user' | 'ama', text }]（招呼語不算，Gemini 的對話要從 user 開始）
  let history = [];
  let busy = false;
  let lastFace = 'happy';

  // 記住開關設定
  try {
    optTranslation.checked = localStorage.getItem('ama.translation') === '1';
    optTailo.checked = localStorage.getItem('ama.tailo') === '1';
  } catch {}
  optTranslation.addEventListener('change', () => save('ama.translation', optTranslation.checked));
  optTailo.addEventListener('change', () => save('ama.tailo', optTailo.checked));
  function save(k, v) { try { localStorage.setItem(k, v ? '1' : '0'); } catch {} }

  function setMood(mood) {
    document.body.dataset.mood = mood;
    statusEl.textContent = STATUS[mood];
  }

  function setFace(face) {
    // 重新觸發一擺全身動畫（跳、搖）
    document.body.dataset.face = 'none';
    void document.body.offsetWidth;
    document.body.dataset.face = face;
  }

  // 拆開模型回答開頭的表情標籤：「〔歡喜〕乖孫……」
  // 回傳 { face, text, pending }；標籤猶未傳完時 pending = true
  function splitFace(raw) {
    const m = raw.match(/^\s*[〔【\[［]([^〕】\]］]{1,4})[〕】\]］]\s*/);
    if (m) return { face: FACES[m[1].trim()] || 'normal', text: raw.slice(m[0].length) };
    if (/^\s*[〔【\[［][^〕】\]］]{0,4}$/.test(raw)) return { face: null, text: '', pending: true };
    return { face: null, text: raw };
  }

  function addMessage(role, text = '') {
    const msg = document.createElement('div');
    msg.className = `msg ${role}`;

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = role === 'ama' ? '媽' : '孫';

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    const textEl = document.createElement('div');
    textEl.className = 'text';
    const transEl = document.createElement('div');
    transEl.className = 'translation';
    transEl.hidden = true;
    bubble.append(textEl, transEl);

    msg.append(avatar, bubble);
    messagesEl.append(msg);

    const view = { msg, textEl, transEl };
    if (role === 'ama') renderAma(view, text);
    else textEl.textContent = text;
    scrollDown();
    return view;
  }

  // 把「（華語：……）」拆出來另外顯示
  function renderAma(view, text) {
    const idx = text.search(/[（(]華語[：:]/);
    const main = idx >= 0 ? text.slice(0, idx).trim() : text;
    const trans = idx >= 0 ? text.slice(idx).trim() : '';
    view.textEl.textContent = main;
    view.transEl.textContent = trans;
    view.transEl.hidden = !trans;
  }

  function scrollDown() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  async function ask(question) {
    question = question.trim();
    if (!question || busy) return;
    busy = true;
    sendBtn.disabled = true;
    input.value = '';
    autoGrow();

    addMessage('user', question);
    const ama = addMessage('ama');
    ama.msg.classList.add('typing');
    setMood('thinking');
    setFace('thinking');

    let full = '';
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: question,
          history,
          showTranslation: optTranslation.checked,
          showTailo: optTailo.checked,
        }),
      });

      if (!res.ok) {
        let msg = '阿媽聽無清楚，你閣問一擺好無？';
        try { msg = (await res.json()).error || msg; } catch {}
        throw new Error(msg);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let face = null;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        full += decoder.decode(value, { stream: true });
        const parsed = splitFace(full);
        if (parsed.pending) continue; // 表情標籤猶未收完
        if (parsed.face && parsed.face !== face) {
          face = parsed.face;
          setFace(face);
        }
        if (parsed.text) {
          ama.msg.classList.remove('typing');
          setMood('talking');
          renderAma(ama, parsed.text);
          scrollDown();
        }
      }
      full += decoder.decode();
      const parsed = splitFace(full);
      if (!parsed.text.trim()) throw new Error('阿媽恬恬無講話……你閣問一擺看覓。');
      renderAma(ama, parsed.text);
      lastFace = parsed.face || 'normal';
      setFace(lastFace);
      // 歷史紀錄保留表情標籤，模型才會繼續照格式回答
      history.push({ role: 'user', text: question }, { role: 'ama', text: full });
    } catch (err) {
      ama.msg.classList.remove('typing');
      ama.msg.classList.add('error');
      const msg = err instanceof TypeError ? '網路斷去矣，阿媽聽無你講話。' : err.message;
      renderAma(ama, msg);
      lastFace = 'worried';
      setFace(lastFace);
    } finally {
      busy = false;
      sendBtn.disabled = false;
      setMood('idle');
      statusEl.textContent = FACE_STATUS[lastFace] || STATUS.idle;
      input.focus();
    }
  }

  function reset() {
    if (busy) return;
    history = [];
    messagesEl.innerHTML = '';
    addMessage('ama', GREETING);
    lastFace = 'happy';
    setFace('happy');
    input.focus();
  }

  // 輸入框自動長高
  function autoGrow() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 140) + 'px';
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    ask(input.value);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      ask(input.value);
    }
  });
  input.addEventListener('input', autoGrow);
  $('#reset').addEventListener('click', reset);

  // 點阿媽：輪流看伊的表情
  $('#ama-figure').addEventListener('click', () => {
    if (busy) return;
    const i = FACE_CYCLE.indexOf(document.body.dataset.face);
    lastFace = FACE_CYCLE[(i + 1) % FACE_CYCLE.length];
    setFace(lastFace);
    statusEl.textContent = FACE_STATUS[lastFace];
  });
  $('#samples').addEventListener('click', (e) => {
    if (e.target.tagName === 'BUTTON') ask(e.target.textContent);
  });

  // 撕日曆：今仔日
  (function calendar() {
    const d = new Date();
    const weeks = ['禮拜日', '拜一', '拜二', '拜三', '拜四', '拜五', '拜六'];
    const yi = ['問阿媽', '食飽', '早睏', '轉去厝', '讀冊', '洗碗', '敲電話'];
    const ji = ['傷晏睏', '食冰', '偏食', '弄手機仔', '烏白開錢', '穿傷少'];
    const seed = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate();
    $('#cal-top').textContent = `民國 ${d.getFullYear() - 1911} 年 ${d.getMonth() + 1} 月`;
    $('#cal-day').textContent = d.getDate();
    $('#cal-week').textContent = weeks[d.getDay()];
    $('#cal-yi').textContent = yi[seed % yi.length];
    $('#cal-ji').textContent = ji[seed % ji.length];
    if (d.getDay() === 0 || d.getDay() === 6) document.querySelector('.calendar').classList.add('holiday');
  })();

  reset();
})();
