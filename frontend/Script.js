{
  "name": "Sara Personal AI",
  "short_name": "Sara",
  "start_url": "./index.html",
  "display": "standalone",
  "background_color": "#000000",
  "theme_color": "#00ffff",
  "icons": [
    {"src": "./icon-192.png", "sizes": "192x192", "type": "image/png"},
    {"src": "./icon-512.png", "sizes": "512x512", "type": "image/png"}
  ]
}
For icons, make two plain square PNG images in Canva, 192 by 192 and 512 by 512, black background with a cyan circle. Name them icon-192.png and icon-512.png and upload them into the frontend folder using Add file, Upload files.
Step 5: script.js (Sara's brain)
Create frontend/script.js and paste this. It is long, so paste all of it.
// ===== SARA: key, models, memory =====
let API_KEY = localStorage.getItem('sara_key');
if (!API_KEY) {
  API_KEY = prompt('Enter your Gemini API Key:');
  if (API_KEY) localStorage.setItem('sara_key', API_KEY.trim());
}
// Model names change often. If you get a 'model not found' error, check aistudio.google.com for current names and edit this list.
const MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-flash-latest'];
const SYSTEM = 'You are Sara, a warm, concise personal voice assistant for Shiva. Reply in 1 to 3 short spoken-style sentences. If the user speaks Telugu, reply in Telugu. No markdown, no emojis.';

let MEMORY = [];
try { MEMORY = JSON.parse(localStorage.getItem('sara_memory') || '[]'); } catch (e) { MEMORY = []; }
function saveMemory() { localStorage.setItem('sara_memory', JSON.stringify(MEMORY.slice(-40))); }

const chat = document.getElementById('chat');
const input = document.getElementById('msg');
const micBtn = document.getElementById('mic-btn');
const camBtn = document.getElementById('cam-btn');
const wakeBtn = document.getElementById('wake-btn');
const langBtn = document.getElementById('lang-btn');
const clearBtn = document.getElementById('clear-btn');
const imgInput = document.getElementById('img-input');
const orb = document.getElementById('orb');
const coreText = document.getElementById('core-text');

function add(t, w) {
  const d = document.createElement('div');
  d.className = 'msg ' + w;
  d.innerText = t;
  chat.appendChild(d);
  chat.scrollTop = chat.scrollHeight;
  return d;
}
function setState(s) {
  const map = { IDLE: ['#0ff', 'SARA READY'], LISTENING: ['#0f0', 'LISTENING'], THINKING: ['#fa0', 'THINKING'] };
  const m = map[s] || map.IDLE;
  orb.style.background = m[0];
  coreText.innerText = m[1];
}
MEMORY.forEach(m => add((m.role === 'user' ? 'YOU: ' : 'SARA: ') + m.text, m.role === 'user' ? 'user' : 'ai'));

// ===== Voice: speak =====
let voices = [];
function loadVoices() { voices = speechSynthesis.getVoices(); }
loadVoices();
speechSynthesis.onvoiceschanged = loadVoices;
let LANG = 'en-US';
function speak(t) {
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t);
  u.lang = LANG;
  u.rate = 1.0;
  const v = voices.find(v => v.lang === LANG) || voices.find(v => v.lang.startsWith(LANG.slice(0, 2)));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}

// ===== Helpers for tools =====
async function getJson(url, ms = 10000) {
  const c = new AbortController();
  const id = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal });
    return await r.json();
  } finally { clearTimeout(id); }
}
function getPosition() {
  return new Promise((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, { timeout: 10000 }));
}

// ===== 15 TOOLS (no API keys needed) =====
async function handleTools(text) {
  const t = text.toLowerCase().trim();

  // 1 Time and date
  if (/\b(time|date|day today)\b/.test(t) || t.includes('సమయం')) {
    return 'It is ' + new Date().toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' }) + '.';
  }
  // 2 Weather
  if (t.includes('weather') || t.includes('వాతావరణం')) {
    try {
      const p = await getPosition();
      const d = await getJson('https://api.open-meteo.com/v1/forecast?latitude=' + p.coords.latitude + '&longitude=' + p.coords.longitude + '&current_weather=true');
      return 'It is ' + d.current_weather.temperature + ' degrees Celsius right now, wind ' + d.current_weather.windspeed + ' kilometres per hour.';
    } catch (e) { return 'I need location permission to check the weather.'; }
  }
  // 3 Timer
  const tm = t.match(/(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?)/);
  if ((t.includes('timer') || t.includes('టైమర్')) && tm) {
    const n = parseInt(tm[1]);
    const u = tm[2];
    const f = /^h/.test(u) ? 3600000 : /^s/.test(u) ? 1000 : 60000;
    setTimeout(() => { const msg = 'Timer done. ' + n + ' ' + u + ' are over.'; add('SARA: ' + msg, 'ai'); speak(msg); }, n * f);
    return 'Timer set for ' + n + ' ' + u + '. Keep this app open.';
  }
  // 4 Dice and coin
  if (/\b(roll|dice|die)\b/.test(t)) return 'You rolled a ' + (Math.floor(Math.random() * 6) + 1) + '.';
  if (/\b(coin|flip|toss)\b/.test(t)) return Math.random() < 0.5 ? 'Heads.' : 'Tails.';
  // 5 Joke
  if (t.includes('joke')) {
    try {
      const d = await getJson('https://official-joke-api.appspot.com/random_joke');
      return d.setup + ' ... ' + d.punchline;
    } catch (e) { return 'I could not fetch a joke right now.'; }
  }
  // 6 Quote
  if (t.includes('quote') || t.includes('motivat')) {
    try {
      const d = await getJson('https://dummyjson.com/quotes/random');
      return d.quote + ' by ' + d.author + '.';
    } catch (e) { return 'I could not fetch a quote right now.'; }
  }
  // 7 News
  if (/\bnews\b/.test(t)) {
    try {
      const ids = await getJson('https://hacker-news.firebaseio.com/v0/topstories.json');
      const items = await Promise.all(ids.slice(0, 3).map(id => getJson('https://hacker-news.firebaseio.com/v0/item/' + id + '.json')));
      return 'Top tech headlines: ' + items.map((x, i) => (i + 1) + '. ' + x.title).join(' ');
    } catch (e) { return 'I could not fetch the news right now.'; }
  }
  // 8 Translate to Telugu
  if (t.startsWith('translate')) {
    const q = text.replace(/translate\s*(this|to telugu)?\s*/i, '').replace(/\s*(to|in|into) telugu\s*$/i, '').trim() || 'hello';
    try {
      const d = await getJson('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=en|te');
      return 'In Telugu: ' + d.responseData.translatedText;
    } catch (e) { return 'Translation failed.'; }
  }
  // 9 Currency
  const cur = t.match(/(\d+(?:\.\d+)?)\s*(usd|dollars?|eur|euros?|gbp|pounds?|inr|rupees?)\s*(?:to|in)\s*(usd|dollars?|eur|euros?|gbp|pounds?|inr|rupees?)/);
  if (cur) {
    const code = s => /^(usd|dollar)/.test(s) ? 'USD' : /^(eur)/.test(s) ? 'EUR' : /^(gbp|pound)/.test(s) ? 'GBP' : 'INR';
    const from = code(cur[2]), to = code(cur[3]);
    try {
      const d = await getJson('https://api.frankfurter.app/latest?amount=' + cur[1] + '&from=' + from + '&to=' + to);
      return cur[1] + ' ' + from + ' is about ' + d.rates[to] + ' ' + to + '.';
    } catch (e) { return 'Currency service error.'; }
  }
  // 10 Word meaning
  const wm = t.match(/(?:meaning of|define|definition of)\s+([a-z]+)/);
  if (wm) {
    try {
      const d = await getJson('https://api.dictionaryapi.dev/api/v2/entries/en/' + wm[1]);
      return wm[1] + ': ' + d[0].meanings[0].definitions[0].definition;
    } catch (e) { return 'I could not find that word.'; }
  }
  // 11 Password
  if (t.includes('password')) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    const arr = new Uint32Array(14);
    crypto.getRandomValues(arr);
    const pw = Array.from(arr, n => chars[n % chars.length]).join('');
    add('SARA: Your password: ' + pw, 'ai');
    return 'I made a strong password and put it on screen. I will not read it aloud.';
  }
  // 15 Bitcoin (checked before generic search)
  if (t.includes('bitcoin') || t.includes('crypto') || /\bbtc\b/.test(t)) {
    try {
      const d = await getJson('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd,inr');
      return 'Bitcoin is ' + d.bitcoin.usd + ' US dollars, or ' + d.bitcoin.inr + ' rupees.';
    } catch (e) { return 'I could not fetch the Bitcoin price.'; }
  }
  // 13 Open apps and sites
  if (/^(please )?open (youtube|google)\b/.test(t)) {
    const site = t.includes('youtube') ? 'https://youtube.com' : 'https://google.com';
    window.open(site, '_blank', 'noopener');
    return 'Opening it now.';
  }
  // 14 Play on YouTube
  const pm = text.match(/^\s*(?:play|youtube)\s+(.+)/i);
  if (pm) {
    window.open('https://www.youtube.com/results?search_query=' + encodeURIComponent(pm[1].trim()), '_blank', 'noopener');
    return 'Searching YouTube for ' + pm[1].trim() + '.';
  }
  // 12 Wikipedia
  const wk = text.match(/^\s*(?:search|look up|who is|what is)\s+(?:for\s+)?(.+)/i);
  if (wk) {
    try {
      const d = await getJson('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(wk[1].trim().replace(/\?$/, '')));
      if (d.extract) return d.extract.split('. ').slice(0, 2).join('. ') + '.';
    } catch (e) { /* fall through to Gemini */ }
  }
  return null;
}

// ===== Gemini brain =====
async function callGemini(contents) {
  if (!API_KEY) throw new Error('API key missing. Clear site data and reopen.');
  let lastErr;
  for (const m of MODELS) {
    try {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM }] }, contents })
      });
      const data = await res.json();
      if (data.error) {
        lastErr = new Error(data.error.message);
        if (/high demand|temporar|quota|rate|unavailable|not found|deprecated|no longer/i.test(data.error.message)) continue;
        throw lastErr;
      }
      return data.candidates[0].content.parts[0].text;
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}
function memoryContents(extra) {
  const c = MEMORY.slice(-12).map(m => ({ role: m.role, parts: [{ text: m.text }] }));
  c.push({ role: 'user', parts: extra });
  return c;
}

// ===== Agent mode =====
function isAgentRequest(t) {
  return /\b(briefing|plan|research|analy[sz]e)\b/i.test(t);
}
async function runAgent(goal) {
  add('SARA: Agent mode. Gathering information...', 'ai');
  const results = {};
  const jobs = { time: 'time', weather: 'weather', news: 'news', bitcoin: 'bitcoin price' };
  for (const k of Object.keys(jobs)) {
    try { results[k] = await handleTools(jobs[k]); } catch (e) { results[k] = 'unavailable'; }
  }
  const prompt = 'Goal: ' + goal + '. Tool results: ' + JSON.stringify(results) + '. Give a short, friendly spoken briefing that answers the goal.';
  return await callGemini(memoryContents([{ text: prompt }]));
}

// ===== Main ask flow =====
async function ask(text) {
  add('YOU: ' + text, 'user');
  const bubble = add('SARA: Thinking...', 'ai');
  setState('THINKING');
  let reply;
  try {
    reply = await handleTools(text);
    if (reply === null) reply = isAgentRequest(text) ? await runAgent(text) : await callGemini(memoryContents([{ text }]));
    MEMORY.push({ role: 'user', text });
    MEMORY.push({ role: 'model', text: reply });
    saveMemory();
    bubble.innerText = 'SARA: ' + reply;
    speak(reply);
  } catch (e) {
    bubble.innerText = 'SARA: ERROR - ' + e.message;
  }
  setState('IDLE');
}

// ===== Vision =====
camBtn.onclick = () => imgInput.click();
imgInput.onchange = () => {
  const file = imgInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    const b64 = reader.result.split(',')[1];
    const q = input.value.trim() || 'What do you see? Describe briefly.';
    input.value = '';
    add('YOU: [PHOTO] ' + q, 'user');
    const bubble = add('SARA: Looking...', 'ai');
    setState('THINKING');
    try {
      const reply = await callGemini(memoryContents([{ text: q }, { inline_data: { mime_type: file.type, data: b64 } }]));
      bubble.innerText = 'SARA: ' + reply;
      speak(reply);
    } catch (e) { bubble.innerText = 'SARA: ERROR - ' + e.message; }
    setState('IDLE');
    imgInput.value = '';
  };
  reader.readAsDataURL(file);
};

// ===== Speech recognition: mic button and wake word =====
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
let wakeOn = false;
let capturing = false;

function makeRec(continuous) {
  const r = new SR();
  r.lang = LANG;
  r.continuous = continuous;
  r.interimResults = false;
  return r;
}

micBtn.onclick = () => {
  if (!SR) { add('SARA: Speech recognition is not supported in this browser.', 'ai'); return; }
  stopWake();
  const r = makeRec(false);
  r.onstart = () => { setState('LISTENING'); micBtn.innerText = 'LISTENING'; };
  r.onresult = e => ask(e.results[0][0].transcript);
  r.onend = () => { micBtn.innerText = 'MIC'; setState('IDLE'); };
  r.start();
};

function startWake() {
  if (!SR) return;
  rec = makeRec(true);
  rec.onresult = e => {
    const heard = e.results[e.results.length - 1][0].transcript.toLowerCase();
    const m = heard.match(/hey,? sara[,.!?]?\s*(.*)/);
    if (m) {
      const cmd = m[1].trim();
      if (cmd) { ask(cmd); }
      else { speak('Yes Shiva?'); setState('LISTENING'); }
    }
  };
  rec.onend = () => { if (wakeOn) { try { rec.start(); } catch (e) {} } };
  try { rec.start(); } catch (e) {}
}
function stopWake() {
  wakeOn = false;
  wakeBtn.classList.remove('active');
  document.getElementById('wake-status').innerText = 'OFF';
  document.getElementById('wake-status').className = 'off';
  if (rec) { try { rec.stop(); } catch (e) {} }
}
wakeBtn.onclick = () => {
  if (wakeOn) { stopWake(); return; }
  wakeOn = true;
  wakeBtn.classList.add('active');
  document.getElementById('wake-status').innerText = 'LISTENING';
  document.getElementById('wake-status').className = 'on';
  startWake();
};

// ===== Language toggle, send, clear =====
langBtn.onclick = () => {
  LANG = LANG === 'en-US' ? 'te-IN' : 'en-US';
  langBtn.innerText = LANG === 'en-US' ? 'EN' : 'TE';
  if (wakeOn) { stopWake(); }
};
document.getElementById('send').onclick = () => {
  const t = input.value.trim();
  if (!t) return;
  input.value = '';
  ask(t);
};
input.addEventListener('keydown', e => { if (e.key === 'Enter') document.getElementById('send').click(); });
clearBtn.onclick = () => {
  MEMORY = [];
  saveMemory();
  chat.innerHTML = '';
  add('SYSTEM: Memory cleared.', 'ai');
};
