/* =========================================================
   Pesanan — parser.js
   Pure functions (no DOM). Used by the app and by unit tests.
   ========================================================= */

const pad = n => String(n).padStart(2,'0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; // local date, not UTC
const addDays = (n, base = new Date()) => { const d = new Date(base.getFullYear(), base.getMonth(), base.getDate()); d.setDate(d.getDate()+n); return d; };
const todayYmd = () => ymd(new Date());
const titleCase = s => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()).trim();

function aliasesOf(m){
  const list = [m.name, ...(m.aliases||'').split(',')].map(a => a.trim().toLowerCase()).filter(Boolean);
  return [...new Set(list)].sort((a,b) => b.length - a.length);
}

/* =========================================================
   2) PEMBACA PANTAS (fallback tanpa internet / tanpa API)
   ========================================================= */
const UNIT_WORDS = new Set('ketul ktl kt biji bijik bj bji bks bungkus bgks bkus keping kpg pcs pc kotak bekas tray x set ekor bh buah'.split(' '));
const FILLER = new Set(['kuih','kueh','kuéh','nasi','nasik']);

function tokenize(t){
  return t.toLowerCase()
    .replace(/(\d)([a-z])/g,'$1 $2').replace(/([a-z])(\d)/g,'$1 $2')
    .replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(Boolean);
}
function numNear(tokens, i, len, dir){
  let k = dir < 0 ? i - 1 : i + len;
  for(let s = 0; s < 3 && k >= 0 && k < tokens.length; s++, k += dir){
    const t = tokens[k];
    if(/^\d{1,4}$/.test(t)) return Number(t);
    if(UNIT_WORDS.has(t) || FILLER.has(t)) continue;
    break;
  }
  return null;
}

function fallbackParse(text, menu = []){
  const tokens = tokenize(text);
  const used = new Set();
  const hits = [];
  menu.forEach(m => {
    for(const a of aliasesOf(m)){
      const at = a.split(/\s+/);
      for(let i = 0; i <= tokens.length - at.length; i++){
        if(at.every((w,j) => tokens[i+j] === w) && ![...Array(at.length).keys()].some(j => used.has(i+j))){
          hits.push({m, i, len: at.length});
          for(let j=0;j<at.length;j++) used.add(i+j);
          return;
        }
      }
    }
  });
  hits.sort((a,b) => a.i - b.i);
  // Tentukan gaya: "20 karipap" (nombor dahulu) atau "karipap 20" (nombor selepas)
  let style = 'after';
  if(hits.length){
    const f = hits[0], l = hits[hits.length-1];
    const fb = numNear(tokens,f.i,f.len,-1), fa = numNear(tokens,f.i,f.len,1);
    if(fb !== null && fa === null) style = 'before';
    else if(fb !== null && fa !== null) style = numNear(tokens,l.i,l.len,1) !== null ? 'after' : 'before';
  }
  const items = hits.map(h => {
    const b = numNear(tokens,h.i,h.len,-1), a = numNear(tokens,h.i,h.len,1);
    const q = style === 'before' ? (b ?? a) : (a ?? b);
    return { name: h.m.name, quantity: q || 1, unit_price: h.m.price };
  });

  const when = parseWhen(text);
  const lower = text.toLowerCase();
  const paid = /\b(dah|doh|sudah|udah|siap|telah)\s*(tf|trf|transfer|bayar|byr|bayo|bank\s?in|masuk)\b/.test(lower)
            && !/\b(nanti|nnti|belum|blm|lom|kang)\s*(sy|saya|ambo)?\s*(tf|trf|transfer|bayar|byr|bayo)\b/.test(lower);
  const mode = /\b(hantar|hanta|antar|anta|hanto|delivery|deliver|pos)\b/.test(lower) ? 'hantar' : 'ambil';
  const phoneM = text.match(/(?:\+?6)?01\d[\s-]?\d{3,4}[\s-]?\d{4}/);
  const notesM = lower.match(/(kurang manis|kurang gula|tak nak pedas|tak pedas|tanpa pedas|lebih pedas|sambal (?:asing|asingkan)|asingkan \w+|extra \w+|untuk (?:kenduri|majlis|jamuan|tahlil|hari jadi|birthday|open house)(?: \w+)?)/);

  return {
    customer_name: parseName(text),
    phone: phoneM ? phoneM[0].replace(/[^\d]/g,'').replace(/^6/,'') : '',
    items,
    pickup_date: when.date || todayYmd(),
    pickup_time: when.time || '',
    delivery_or_pickup: mode,
    payment_status: paid ? 'dah bayar' : 'belum bayar',
    notes: notesM ? notesM[1].charAt(0).toUpperCase() + notesM[1].slice(1) : ''
  };
}

function parseWhen(text){
  const s = text.toLowerCase();
  let date = null, h = null, m = 0;
  if(/\blusa\b/.test(s)) date = ymd(addDays(2));
  else if(/\b(esok|esoq|besok|besoq|isok)\b/.test(s)) date = ymd(addDays(1));
  else if(/\b(hari ni|harini|hari ini|arini|ari ni|today)\b/.test(s)) date = todayYmd();
  else {
    const map = {ahad:0, isnin:1, senin:1, selasa:2, rabu:3, khamis:4, jumaat:5, jumat:5, sabtu:6};
    for(const k in map){
      if(new RegExp('\\b' + k + '\\b').test(s)){ const diff = ((map[k] - new Date().getDay()) + 7) % 7 || 7; date = ymd(addDays(diff)); break; }
    }
  }
  if(!date){
    const dm = s.match(/\b(\d{1,2})[\/](\d{1,2})(?:[\/](\d{2,4}))?\b/);
    if(dm){ const now = new Date(); let y = dm[3] ? Number(dm[3]) : now.getFullYear(); if(y < 100) y += 2000; const d = new Date(y, Number(dm[2])-1, Number(dm[1])); if(!isNaN(d)) date = ymd(d); }
  }
  const tm = s.match(/\b(?:pukul|pkl|pkul|jam|kul)\s*(\d{1,2})(?:[.:](\d{2}))?/);
  const pm = s.match(/\b(ptg|petang|ptng|pttg|tgh|tengahari|tengah hari|mlm|malam)\b/);
  const am = /\b(pagi|pg|pgi)\b/.test(s);
  if(tm){
    h = Number(tm[1]); m = tm[2] ? Number(tm[2]) : 0;
    if(pm && h < 12){ if(/tgh|tengah/.test(pm[1])){ if(h < 6) h += 12; } else h += 12; }
  } else if(pm){
    const k = pm[1];
    if(/tgh|tengah/.test(k)){ h = 12; m = 30; } else if(/mlm|malam/.test(k)) h = 20; else h = 17;
  } else if(am) h = 9;
  return { date, time: h === null ? '' : `${pad(Math.min(h,23))}:${pad(m)}` };
}

function parseName(text){
  let m = text.match(/nama\s*(?:sy|saya|ambo|aku|kawe)?\s*[:\-]?\s*((?:kak|abg|abang|cik|puan|pn|en|encik|mak|makcik|mek|che|tok|wan|pak|pakcik|ustazah|cikgu)?\s*[a-z]+)/i);
  if(m) return titleCase(m[1]);
  m = text.match(/(?:^|\n|\s)[-–—~]\s*([A-Za-z][A-Za-z@'. ]{1,28})\s*$/);
  if(m) return titleCase(m[1]);
  m = text.match(/\b(?:ni|ini)\s+((?:kak|abg|abang|cik|puan|mak|pak|cikgu|ustazah)\s+[a-z]+)/i);
  if(m) return titleCase(m[1]);
  return '';
}


if (typeof module !== 'undefined' && module.exports) {
  module.exports = { pad, ymd, addDays, todayYmd, titleCase, aliasesOf, tokenize, numNear, fallbackParse, parseWhen, parseName };
}
