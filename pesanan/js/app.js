/* =========================================================
   Pesanan — Pembantu Tempahan AI untuk perniagaan rumah
   Single-file app. Data disimpan dalam localStorage.
   ========================================================= */

const STORE_KEY = 'pesanan_app_v2';

/* ---------- Helpers ---------- */
const DAYS = ['Ahad','Isnin','Selasa','Rabu','Khamis','Jumaat','Sabtu'];
const DAYS_S = ['Ahd','Isn','Sel','Rab','Kha','Jum','Sab'];
const MONTHS = ['Januari','Februari','Mac','April','Mei','Jun','Julai','Ogos','September','Oktober','November','Disember'];
const parseYmd = s => { const [y,m,d] = String(s).split('-').map(Number); return new Date(y, m-1, d); };
const dayDiff = s => Math.round((parseYmd(s) - parseYmd(todayYmd())) / 864e5);
const fmtDateLong = s => { const d = parseYmd(s); return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
function relDay(s){
  if(!s) return 'Tiada tarikh';
  const diff = dayDiff(s);
  if(diff === 0) return 'Hari ini';
  if(diff === 1) return 'Esok';
  if(diff === 2) return 'Lusa';
  if(diff === -1) return 'Semalam';
  return fmtDateLong(s);
}
function fmtTime(t){
  if(!t) return '';
  const [h,m] = t.split(':').map(Number);
  const part = h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam';
  return `${h % 12 || 12}:${pad(m)} ${part}`;
}
const rm = n => 'RM' + (Number(n) || 0).toFixed(2);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const orderTotal = o => (o.items || []).reduce((a,i) => a + (Number(i.quantity)||0) * (Number(i.unit_price)||0), 0);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,6);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- Data awal (demo) ---------- */
const DEFAULT_MENU = [
  {id:'m1', name:'Kuih Lapis', price:0.8, unit:'ketul', aliases:'lapis, lapih, kuih lapih, kueh lapis', ingredients:'Tepung beras 120 g; Tepung ubi 80 g; Santan 300 ml; Gula 120 g'},
  {id:'m2', name:'Karipap', price:1.0, unit:'biji', aliases:'kari pap, karipap pusing, epok, epok epok, karipak', ingredients:'Tepung gandum 250 g; Kentang 300 g; Marjerin 40 g'},
  {id:'m3', name:'Seri Muka', price:1.2, unit:'ketul', aliases:'serimuka, sri muka, srimuka', ingredients:'Beras pulut 200 g; Santan 250 ml; Telur 2 biji; Daun pandan 5 helai'},
  {id:'m4', name:'Kuih Koci', price:0.8, unit:'biji', aliases:'koci, kueh koci', ingredients:'Tepung pulut 150 g; Kelapa parut 120 g; Gula melaka 80 g'},
  {id:'m5', name:'Nasi Kerabu', price:7.0, unit:'bungkus', aliases:'kerabu, nasik kerabu, nasi kerabu biru', ingredients:'Beras 1200 g; Ikan goreng 10 ekor; Ulam 300 g; Kerisik 150 g'}
];

function sampleOrders(){
  const S = [
    ['Kak Ani','0123456789',[['m1',20],['m2',10]],0,'17:00','ambil','belum bayar','baru','Kurang manis sikit'],
    ['Cikgu Faridah','0139876543',[['m3',30]],0,'10:00','hantar','dah bayar','siap',''],
    ['Abang Mat','0175551234',[['m5',5]],1,'12:30','ambil','belum bayar','baru','Sambal asingkan'],
    ['Puan Rosnah','0194442211',[['m2',50],['m4',30]],1,'08:00','ambil','dah bayar','baru','Untuk kenduri tahlil'],
    ['Kak Yah','0167778899',[['m1',40]],2,'16:00','hantar','belum bayar','baru',''],
    ['Encik Hafiz','0112345678',[['m5',8]],-1,'12:00','ambil','dah bayar','siap',''],
    ['Siti Aishah','0148889900',[['m2',20],['m3',10]],-2,'17:30','ambil','dah bayar','siap',''],
    ['Mak Long','0193334455',[['m4',40]],-3,'09:00','ambil','belum bayar','siap',''],
    ['Ustazah Nor','0126667788',[['m1',30],['m3',20]],-4,'15:00','hantar','dah bayar','siap',''],
    ['Pak Su Din','0182223344',[['m5',12]],-5,'12:00','ambil','dah bayar','siap',''],
    ['Kak Zue','0135556677',[['m2',25]],-6,'17:00','ambil','dah bayar','siap','']
  ];
  return S.map(([n,p,items,off,t,mode,pay,st,notes]) => ({
    id: uid(), customer_name:n, phone:p,
    items: items.map(([mid,q]) => { const m = DEFAULT_MENU.find(x=>x.id===mid); return {name:m.name, quantity:q, unit_price:m.price}; }),
    pickup_date: ymd(addDays(off)), pickup_time:t, delivery_or_pickup:mode,
    payment_status:pay, status:st, notes, source:'demo', created_at: Date.now()
  }));
}

function freshDb(){
  return {
    businessName: 'Dapur Mak Cik Rohani',
    bank: 'Maybank 1234 5678 9012 (Rohani bt Ali)',
    menu: JSON.parse(JSON.stringify(DEFAULT_MENU)),
    orders: sampleOrders(),
    ai: { url:'', key:'', model:'' }
  };
}

let db;
let ui = { view:'baru', filter:'semua', prepDay:0, draft:null, draftSource:null, draftNote:'', editingId:null, sheetOrderId:null, msgType:'confirm', confirmDel:false };

function load(){
  try { const s = localStorage.getItem(STORE_KEY); if(s){ db = JSON.parse(s); } } catch(e){}
  if(!db || !Array.isArray(db.orders)) db = freshDb();
  db.ai = db.ai || {url:'',key:'',model:''};
}
function save(){ try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); } catch(e){} }

/* ---------- Menu matching ---------- */
function findMenu(name){
  if(!name) return null;
  const n = name.toLowerCase().trim();
  let hit = db.menu.find(m => aliasesOf(m).includes(n));
  if(!hit) hit = db.menu.find(m => aliasesOf(m).some(a => n.includes(a) || a.includes(n)));
  return hit || null;
}

/* =========================================================
   1) PEMBACA AI (ILMU / mana-mana API gaya OpenAI)
   ========================================================= */
function buildSystemPrompt(){
  const menuList = db.menu.map(m => `- ${m.name} (RM${Number(m.price).toFixed(2)} se${m.unit}; nama lain: ${m.aliases||'-'})`).join('\n');
  return `Anda pembantu tempahan untuk perniagaan makanan rumah di Malaysia bernama "${db.businessName}".
Tugas: baca mesej WhatsApp pelanggan dan tukar kepada JSON pesanan.

Mesej mungkin dalam Bahasa Melayu, loghat Kelantan/Terengganu/utara, atau singkatan. Contoh:
nk/nok/nak = mahu, ngan/dgn = dengan, sy/ambo/kawe = saya, ptg = petang, pg = pagi, mlm = malam,
esok/esoq/besok = hari esok, lusa = 2 hari lagi, ktl/ketul, bj/bijik = biji, bks = bungkus,
tf/trf = transfer, doh/dah/sudah = sudah, blm/lom = belum, ambik/amik = ambil, anta/hanta = hantar, lapih = lapis.

Tarikh hari ini: ${todayYmd()} (${fmtDateLong(todayYmd())}). Tukar tarikh relatif (esok, lusa, hari Jumaat) kepada tarikh sebenar YYYY-MM-DD.

Menu kedai:
${menuList}

Padankan item kepada nama menu yang tepat. Jika item tiada dalam menu, kekalkan nama asal dan unit_price 0.

Balas HANYA dengan JSON sah, tanpa penjelasan, mengikut format:
{"customer_name":"","phone":"","items":[{"name":"","quantity":0,"unit_price":0}],"pickup_date":"YYYY-MM-DD","pickup_time":"HH:MM","delivery_or_pickup":"ambil|hantar","payment_status":"belum bayar|dah bayar","notes":""}
Jika maklumat tiada, guna "" (atau "belum bayar" untuk bayaran, "ambil" untuk cara ambil).`;
}

/* Proksi (cth: /.netlify/functions/ilmu) tidak perlu key di browser */
function aiReady(){ const {url, key} = db.ai || {}; return !!(url && (key || url.startsWith('/'))); }

async function aiParse(text){
  const {url, key, model} = db.ai;
  if(!aiReady()) throw new Error('no-config');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try{
    const body = { temperature: 0, messages: [{role:'system', content: buildSystemPrompt()}, {role:'user', content: text}] };
    if(model) body.model = model;
    const res = await fetch(url, {
      method:'POST', signal: ctrl.signal,
      headers: key ? {'Content-Type':'application/json', 'Authorization':'Bearer ' + key} : {'Content-Type':'application/json'},
      body: JSON.stringify(body)
    });
    if(!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || data?.output_text || '';
    const json = content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1);
    return normalizeOrder(JSON.parse(json));
  } finally { clearTimeout(timer); }
}

function normalizeOrder(o){
  const items = (Array.isArray(o.items) ? o.items : []).map(it => {
    const m = findMenu(it.name);
    return { name: m ? m.name : String(it.name||'Item'), quantity: Math.max(1, parseInt(it.quantity)||1), unit_price: m ? m.price : (Number(it.unit_price)||0) };
  });
  return {
    customer_name: String(o.customer_name||'').trim(),
    phone: String(o.phone||'').replace(/[^\d+]/g,''),
    items,
    pickup_date: /^\d{4}-\d{2}-\d{2}$/.test(o.pickup_date||'') ? o.pickup_date : todayYmd(),
    pickup_time: /^\d{1,2}:\d{2}$/.test(o.pickup_time||'') ? o.pickup_time.padStart(5,'0') : '',
    delivery_or_pickup: /hantar|deliver/i.test(o.delivery_or_pickup||'') ? 'hantar' : 'ambil',
    payment_status: /dah|sudah|paid/i.test(o.payment_status||'') ? 'dah bayar' : 'belum bayar',
    notes: String(o.notes||'')
  };
}

/* Pilih AI dahulu, kalau gagal guna pembaca pantas */
async function parseOrder(text){
  if(aiReady()){
    try { return { data: await aiParse(text), source:'ai' }; }
    catch(e){ console.warn('AI gagal, guna pembaca pantas:', e); await sleep(300); return { data: fallbackParse(text, db.menu), source:'offline', note:'AI tidak dapat dihubungi — guna pembaca pantas.' }; }
  }
  await sleep(700);
  return { data: fallbackParse(text, db.menu), source:'offline', note:'' };
}

/* =========================================================
   MESEJ WHATSAPP
   ========================================================= */
function itemsLines(o){ return o.items.map(i => { const m = findMenu(i.name); return `• ${i.quantity} ${m ? m.unit : ''} ${i.name} — ${rm(i.quantity*i.unit_price)}`.replace(/\s+/g,' ').replace('• ','• '); }).join('\n'); }
function whenText(o){ return `${fmtDateLong(o.pickup_date)}${o.pickup_time ? ', ' + fmtTime(o.pickup_time) : ''}`; }
function buildMessage(o, type){
  const name = o.customer_name || 'tuan/puan';
  if(type === 'confirm'){
    return `Assalamualaikum ${name} 😊\nTerima kasih atas tempahan! Ini butiran pesanan:\n\n${itemsLines(o)}\n\nJumlah: *${rm(orderTotal(o))}*\n${o.delivery_or_pickup === 'hantar' ? 'Hantar' : 'Ambil'}: ${whenText(o)}${o.notes ? '\nCatatan: ' + o.notes : ''}\nBayaran: ${o.payment_status === 'dah bayar' ? 'Dah diterima ✅' : 'Belum bayar'}\n${o.payment_status === 'dah bayar' ? '' : '\nBoleh transfer ke:\n' + db.bank + '\n'}\n— ${db.businessName}`;
  }
  if(type === 'remind'){
    return `Assalamualaikum ${name}, maaf mengganggu 🙏\nSekadar peringatan lembut untuk bayaran tempahan (${o.items.map(i => i.quantity + ' ' + i.name).join(', ')}) berjumlah *${rm(orderTotal(o))}* untuk ${relDay(o.pickup_date).toLowerCase() === 'hari ini' ? 'hari ini' : fmtDateLong(o.pickup_date)}.\n\nBoleh transfer ke:\n${db.bank}\n\nKalau dah bayar, abaikan mesej ni ya. Terima kasih banyak! 😊\n— ${db.businessName}`;
  }
  return `Assalamualaikum ${name} 🎉\nTempahan ${name} dah siap!\n\n${itemsLines(o)}\n\n${o.delivery_or_pickup === 'hantar' ? 'Kami akan hantar sekejap lagi.' : 'Boleh datang ambil bila-bila masa sesuai.'}${o.payment_status === 'dah bayar' ? '' : '\nJumlah perlu dibayar: *' + rm(orderTotal(o)) + '*'}\n\nTerima kasih sebab sokong kami 💚\n— ${db.businessName}`;
}
function waLink(phone, text){
  let p = String(phone||'').replace(/[^\d]/g,'');
  if(p.startsWith('0')) p = '6' + p;
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}
async function copyText(text){
  try { await navigator.clipboard.writeText(text); }
  catch(e){ const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try{document.execCommand('copy');}catch(_){} t.remove(); }
  toast('Mesej disalin 📋');
}

/* =========================================================
   UI: header, nav, toast, sheet
   ========================================================= */
const ICONS = {
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  prep:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z"/><path d="M2 11h20M9 7c0-1.5 1-2 1-3M14 7c0-1.5 1-2 1-3"/></svg>',
  chart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  plus:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
};

function renderChrome(){
  document.getElementById('bizName').textContent = db.businessName;
  document.getElementById('todayStr').textContent = fmtDateLong(todayYmd()) + ' ' + new Date().getFullYear();
  const t = todayYmd();
  const todays = db.orders.filter(o => o.pickup_date === t);
  const unpaid = db.orders.filter(o => o.payment_status !== 'dah bayar');
  const pending = todays.filter(o => o.status !== 'siap').length;
  document.getElementById('hstats').innerHTML = `
    <div class="hstat"><small>Pesanan hari ini</small><b>${todays.length}</b></div>
    <div class="hstat"><small>Belum siap</small><b>${pending}</b></div>
    <div class="hstat"><small>Belum bayar</small><b>${rm(unpaid.reduce((a,o)=>a+orderTotal(o),0)).replace('.00','')}</b></div>`;
  const unpaidCount = unpaid.length;
  const tab = (v, icon, label, extra='') => `<button class="${ui.view===v?'on':''}" onclick="setView('${v}')">${ICONS[icon]}<span>${label}</span>${extra}</button>`;
  document.getElementById('tabs').innerHTML =
    tab('senarai','list','Pesanan', unpaidCount ? `<i class="nbadge">${unpaidCount}</i>` : '') +
    tab('prep','prep','Senarai Buat') +
    `<button class="new-btn ${ui.view==='baru'?'on':''}" onclick="setView('baru')"><div class="plus">${ICONS.plus}</div><span>Baru</span></button>` +
    tab('ringkasan','chart','Ringkasan') +
    tab('tetapan','gear','Menu');
}

let toastTimer;
function toast(msg){
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}
function openSheet(html){
  const s = document.getElementById('sheet');
  s.innerHTML = '<div class="grab"></div>' + html;
  s.classList.add('show'); document.getElementById('overlay').classList.add('show');
}
function closeSheet(){
  document.getElementById('sheet').classList.remove('show');
  document.getElementById('overlay').classList.remove('show');
  ui.sheetOrderId = null; ui.confirmDel = false;
}

function setView(v){ ui.view = v; render(); window.scrollTo({top:0, behavior:'smooth'}); }

function render(){
  renderChrome();
  const app = document.getElementById('app');
  const views = { baru: viewBaru, senarai: viewSenarai, prep: viewPrep, ringkasan: viewRingkasan, tetapan: viewTetapan };
  app.innerHTML = `<div class="fade-in">${(views[ui.view] || viewBaru)()}</div>`;
  if(ui.view === 'baru' && ui.draft) renderDraft();
}

/* =========================================================
   VIEW: PESANAN BARU
   ========================================================= */
const SAMPLE_MSGS = [
  {label:'Biasa', text:'Assalamualaikum kak, saya nak tempah 30 ketul kuih lapis dan 20 biji karipap untuk hari Jumaat pukul 4 petang. Nanti saya transfer ya. Nama saya Farah, 0123344556'},
  {label:'Singkatan', text:'kak nk kuih lapis 20 ketul ngan karipap 10, ambik esok ptg. nnti sy tf. - Kak Ani'},
  {label:'Loghat Kelantan', text:'Assalamualaikum kak, ambo nok kirim karipap 30 bijik ngan kuih lapih 20, ambik pagi lusa. Doh tf doh. Nama ambo Mek Yah'}
];

function viewBaru(){
  const aiOn = aiReady();
  return `
    <h2 class="title">Pesanan Baru</h2>
    <p class="sub">Tampal mesej pelanggan — AI akan susun jadi pesanan.</p>
    <section class="card">
      <label class="label" for="msg">Tampal mesej WhatsApp di sini</label>
      <textarea id="msg" placeholder="Contoh: kak nk kuih lapis 20 ketul ngan karipap 10, ambik esok ptg…"></textarea>
      <div class="samples">
        <div class="small muted" style="margin-bottom:6px">Cuba contoh mesej:</div>
        <div class="chips">${SAMPLE_MSGS.map((s,i) => `<button class="chip" onclick="useSample(${i})">💬 ${s.label}</button>`).join('')}</div>
      </div>
      <button class="btn primary block" style="min-height:54px;font-size:16px" onclick="readMessage()">✨ Baca Pesanan</button>
      <div class="ai-line"><span class="dot ${aiOn?'on':''}"></span>${aiOn ? 'Disambung ke AI (' + esc(db.ai.model || 'ILMU') + ')' : 'Mod pembaca pantas — sambung AI ILMU di tab Menu'}</div>
    </section>
    <div id="review"></div>
    ${ui.draft ? '' : `<button class="btn ghost block" onclick="manualOrder()">✍️ Tambah pesanan secara manual</button>`}
  `;
}
function useSample(i){ const el = document.getElementById('msg'); el.value = SAMPLE_MSGS[i].text; el.focus(); }
function manualOrder(){
  ui.editingId = null; ui.draftSource = 'manual'; ui.draftNote = ''; ui.draftText = '';
  ui.draft = { customer_name:'', phone:'', items:[{name: db.menu[0]?.name || '', quantity:1, unit_price: db.menu[0]?.price || 0}], pickup_date: ymd(addDays(1)), pickup_time:'', delivery_or_pickup:'ambil', payment_status:'belum bayar', notes:'' };
  render(); scrollToReview();
}

async function readMessage(){
  const text = (document.getElementById('msg').value || '').trim();
  if(!text){ toast('Tampal mesej dahulu 🙂'); return; }
  const box = document.getElementById('review');
  box.innerHTML = `<section class="card loading"><div class="kuih-loader"><i></i><i></i><i></i></div><b>Sedang membaca mesej…</b><span class="small muted">Mengenal pasti item, kuantiti, tarikh & bayaran</span></section>`;
  box.scrollIntoView({behavior:'smooth', block:'center'});
  const res = await parseOrder(text);
  ui.draft = res.data; ui.draftSource = res.source; ui.draftNote = res.note || ''; ui.draftText = text; ui.editingId = null;
  if(!ui.draft.items.length) ui.draft.items.push({name: db.menu[0]?.name || '', quantity:1, unit_price: db.menu[0]?.price || 0});
  render();
  document.getElementById('msg').value = text;
  scrollToReview();
}
function scrollToReview(){ setTimeout(() => document.getElementById('review')?.scrollIntoView({behavior:'smooth', block:'start'}), 60); }

function renderDraft(){
  const d = ui.draft, box = document.getElementById('review');
  if(!box) return;
  const srcTag = ui.draftSource === 'ai' ? '<span class="tag ai">✨ Dibaca oleh AI</span>' : ui.draftSource === 'offline' ? '<span class="tag off">⚡ Pembaca pantas</span>' : ui.draftSource === 'edit' ? '<span class="tag mode">✏️ Edit</span>' : '<span class="tag mode">✍️ Manual</span>';
  const menuOpts = sel => db.menu.map(m => `<option ${m.name===sel?'selected':''}>${esc(m.name)}</option>`).join('') + (sel && !db.menu.some(m=>m.name===sel) ? `<option selected>${esc(sel)}</option>` : '');
  box.innerHTML = `
  <section class="card fade-in">
    <div class="review-head"><h3>${ui.editingId ? 'Edit pesanan' : 'Semak pesanan'}</h3>${srcTag}</div>
    ${ui.draftNote ? `<div class="small" style="color:var(--red);margin-bottom:10px">${esc(ui.draftNote)}</div>` : ''}
    ${ui.draftText ? `<div class="src-box">💬 ${esc(ui.draftText)}</div>` : ''}
    <div class="grid2">
      <label class="field"><span>Nama pelanggan</span><input type="text" value="${esc(d.customer_name)}" placeholder="cth: Kak Ani" oninput="ui.draft.customer_name=this.value"></label>
      <label class="field"><span>No. telefon</span><input type="tel" value="${esc(d.phone)}" placeholder="01x-xxxxxxx" oninput="ui.draft.phone=this.value"></label>
    </div>
    <span class="label" style="margin-top:4px">Item</span>
    <div class="item-row small muted" style="margin-bottom:4px"><span>Menu</span><span>Kuantiti</span><span>Harga/unit</span><span></span></div>
    ${d.items.map((it,i) => `
      <div class="item-row">
        <select onchange="pickItem(${i}, this.value)">${menuOpts(it.name)}</select>
        <input type="number" min="1" inputmode="numeric" value="${it.quantity}" oninput="ui.draft.items[${i}].quantity=Number(this.value);updTotal()">
        <input type="number" step="0.1" min="0" inputmode="decimal" value="${it.unit_price}" oninput="ui.draft.items[${i}].unit_price=Number(this.value);updTotal()">
        <button class="x" onclick="removeItem(${i})" aria-label="Buang">×</button>
      </div>`).join('')}
    <button class="btn sm ghost" onclick="addItem()">+ Tambah item</button>
    <div class="total-bar"><span class="muted">Jumlah</span><b id="draftTotal">${rm(orderTotal(d))}</b></div>
    <div class="grid2">
      <label class="field"><span>Tarikh</span><input type="date" value="${d.pickup_date}" onchange="ui.draft.pickup_date=this.value"></label>
      <label class="field"><span>Masa</span><input type="time" value="${d.pickup_time}" onchange="ui.draft.pickup_time=this.value"></label>
      <label class="field"><span>Cara</span><select onchange="ui.draft.delivery_or_pickup=this.value"><option value="ambil" ${d.delivery_or_pickup==='ambil'?'selected':''}>Ambil sendiri</option><option value="hantar" ${d.delivery_or_pickup==='hantar'?'selected':''}>Hantar</option></select></label>
      <label class="field"><span>Bayaran</span><select onchange="ui.draft.payment_status=this.value"><option value="belum bayar" ${d.payment_status!=='dah bayar'?'selected':''}>Belum bayar</option><option value="dah bayar" ${d.payment_status==='dah bayar'?'selected':''}>Dah bayar</option></select></label>
    </div>
    <label class="field"><span>Catatan</span><input type="text" value="${esc(d.notes)}" placeholder="cth: kurang manis" oninput="ui.draft.notes=this.value"></label>
    <div class="row-btns" style="margin-top:6px">
      <button class="btn ghost" onclick="cancelDraft()">Batal</button>
      <button class="btn primary" onclick="saveDraft()">💾 Simpan</button>
    </div>
  </section>`;
}
function updTotal(){ const el = document.getElementById('draftTotal'); if(el) el.textContent = rm(orderTotal(ui.draft)); }
function pickItem(i, name){ const m = findMenu(name); ui.draft.items[i].name = name; if(m) ui.draft.items[i].unit_price = m.price; renderDraft(); }
function addItem(){ const m = db.menu[0]; ui.draft.items.push({name: m?.name || '', quantity:1, unit_price: m?.price || 0}); renderDraft(); }
function removeItem(i){ ui.draft.items.splice(i,1); renderDraft(); }
function cancelDraft(){ ui.draft = null; ui.editingId = null; ui.draftText = ''; render(); }
function saveDraft(){
  const d = ui.draft;
  d.items = d.items.filter(i => i.name && i.quantity > 0);
  if(!d.items.length){ toast('Tambah sekurang-kurangnya satu item'); renderDraft(); return; }
  if(!d.customer_name.trim()) d.customer_name = 'Pelanggan';
  let id;
  if(ui.editingId){
    const idx = db.orders.findIndex(o => o.id === ui.editingId);
    if(idx > -1) db.orders[idx] = {...db.orders[idx], ...d};
    id = ui.editingId; toast('Pesanan dikemas kini ✅');
  } else {
    id = uid();
    db.orders.push({...d, id, status:'baru', source: ui.draftSource, source_text: ui.draftText || '', created_at: Date.now()});
    toast('Pesanan disimpan ✅');
  }
  save();
  ui.draft = null; ui.editingId = null; ui.draftText = '';
  ui.view = 'senarai'; render();
  setTimeout(() => openOrder(id, 'confirm'), 250);
}

/* =========================================================
   VIEW: SENARAI PESANAN
   ========================================================= */
function viewSenarai(){
  const t = todayYmd();
  const all = db.orders;
  const filters = [
    ['semua','Semua', all.length],
    ['hari','Hari ini', all.filter(o=>o.pickup_date===t).length],
    ['belum','Belum bayar', all.filter(o=>o.payment_status!=='dah bayar').length],
    ['aktif','Belum siap', all.filter(o=>o.status!=='siap').length]
  ];
  let list = all.slice();
  if(ui.filter === 'hari') list = list.filter(o => o.pickup_date === t);
  if(ui.filter === 'belum') list = list.filter(o => o.payment_status !== 'dah bayar');
  if(ui.filter === 'aktif') list = list.filter(o => o.status !== 'siap');
  list.sort((a,b) => (a.pickup_date + (a.pickup_time||'99')).localeCompare(b.pickup_date + (b.pickup_time||'99')));

  const groups = [['Hari ini', o => dayDiff(o.pickup_date) === 0], ['Esok', o => dayDiff(o.pickup_date) === 1], ['Akan datang', o => dayDiff(o.pickup_date) > 1], ['Sebelum ini', o => dayDiff(o.pickup_date) < 0]];
  let html = '';
  groups.forEach(([label, fn]) => {
    let g = list.filter(fn);
    if(label === 'Sebelum ini') g = g.reverse();
    if(!g.length) return;
    html += `<div class="group-title"><span>${label}</span><span>${rm(g.reduce((a,o)=>a+orderTotal(o),0))}</span></div>` + g.map(orderCard).join('');
  });
  return `
    <h2 class="title">Senarai Pesanan</h2>
    <p class="sub">Tekan pesanan untuk tanda bayar, siap atau hantar mesej.</p>
    <div class="chips">${filters.map(([k,l,n]) => `<button class="chip ${ui.filter===k?'on':''}" onclick="ui.filter='${k}';render()">${l}<span class="n">${n}</span></button>`).join('')}</div>
    ${html || `<div class="empty"><div class="big">🧺</div>Tiada pesanan di sini.<br><button class="btn primary" style="margin-top:14px" onclick="setView('baru')">+ Pesanan baru</button></div>`}
  `;
}
function orderCard(o){
  const paid = o.payment_status === 'dah bayar';
  return `<article class="order ${paid?'paid':''} ${o.status==='siap'?'siap':''}" onclick="openOrder('${o.id}')">
    <div class="o-top">
      <div class="avatar">${esc((o.customer_name||'?').replace(/^(kak|abang|abg|cik|puan|pn|encik|en|mak|pak|cikgu|ustazah)\s+/i,'').charAt(0).toUpperCase())}</div>
      <div class="o-name"><b>${esc(o.customer_name)}</b><small>${relDay(o.pickup_date)}${o.pickup_time ? ' · ' + fmtTime(o.pickup_time) : ''}</small></div>
      <div class="o-amt">${rm(orderTotal(o))}</div>
    </div>
    <div class="o-items">${o.items.map(i => `<b>${i.quantity}</b> × ${esc(i.name)}`).join(' &nbsp;·&nbsp; ')}</div>
    <div class="o-tags">
      <span class="tag ${paid?'paid':'unpaid'}">${paid?'✓ Dah bayar':'● Belum bayar'}</span>
      ${o.status==='siap' ? '<span class="tag done">✓ Siap</span>' : ''}
      <span class="tag mode">${o.delivery_or_pickup==='hantar'?'🛵 Hantar':'🏠 Ambil'}</span>
      ${o.source==='ai' ? '<span class="tag ai">✨ AI</span>' : ''}
      ${o.notes ? `<span class="tag off">📝 ${esc(o.notes)}</span>` : ''}
    </div>
  </article>`;
}

/* ---------- Order sheet ---------- */
function openOrder(id, msgType){
  const o = db.orders.find(x => x.id === id); if(!o) return;
  ui.sheetOrderId = id; if(msgType) ui.msgType = msgType; else if(!ui.msgType) ui.msgType = 'confirm';
  const paid = o.payment_status === 'dah bayar';
  const msg = buildMessage(o, ui.msgType);
  openSheet(`
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px">
      <div><h3>${esc(o.customer_name)}</h3><div class="small muted">${esc(o.phone || 'Tiada no. telefon')}</div></div>
      <div style="text-align:right"><div style="font-size:22px;font-weight:800">${rm(orderTotal(o))}</div><span class="tag ${paid?'paid':'unpaid'}">${paid?'Dah bayar':'Belum bayar'}</span></div>
    </div>
    <div class="card" style="padding:12px 14px">
      ${o.items.map(i => `<div class="kv"><span>${i.quantity} × ${esc(i.name)}</span><span>${rm(i.quantity*i.unit_price)}</span></div>`).join('')}
      <div class="kv"><span>${o.delivery_or_pickup==='hantar'?'Hantar':'Ambil'}</span><span>${whenText(o)}</span></div>
      ${o.notes ? `<div class="kv"><span>Catatan</span><span>${esc(o.notes)}</span></div>` : ''}
    </div>
    <div class="row-btns" style="margin-bottom:14px">
      <button class="btn ${paid?'ghost':'primary'}" onclick="togglePaid('${o.id}')">${paid?'↺ Tanda belum bayar':'💰 Tanda dah bayar'}</button>
      <button class="btn ${o.status==='siap'?'ghost':'yellow'}" onclick="toggleDone('${o.id}')">${o.status==='siap'?'↺ Belum siap':'✅ Tanda siap'}</button>
    </div>
    <span class="label">Mesej WhatsApp</span>
    <div class="seg">
      <button class="${ui.msgType==='confirm'?'on':''}" onclick="openOrder('${o.id}','confirm')">Pengesahan</button>
      <button class="${ui.msgType==='remind'?'on':''}" onclick="openOrder('${o.id}','remind')">Ingat bayar</button>
      <button class="${ui.msgType==='ready'?'on':''}" onclick="openOrder('${o.id}','ready')">Dah siap</button>
    </div>
    <textarea class="msg-preview" id="msgPrev">${esc(msg)}</textarea>
    <div class="row-btns" style="margin:10px 0 16px">
      <button class="btn ghost" onclick="copyText(document.getElementById('msgPrev').value)">📋 Salin</button>
      <a class="btn wa" style="flex:1;text-decoration:none" target="_blank" rel="noopener" onclick="this.href=waLink('${esc(o.phone)}', document.getElementById('msgPrev').value)" href="#">Buka WhatsApp</a>
    </div>
    <div class="row-btns">
      <button class="btn ghost" onclick="editOrder('${o.id}')">✏️ Edit</button>
      <button class="btn danger" id="delBtn" onclick="deleteOrder('${o.id}')">${ui.confirmDel ? 'Tekan lagi untuk padam' : '🗑️ Padam'}</button>
    </div>
  `);
}
function togglePaid(id){ const o = db.orders.find(x=>x.id===id); o.payment_status = o.payment_status==='dah bayar' ? 'belum bayar' : 'dah bayar'; save(); render(); openOrder(id); toast(o.payment_status==='dah bayar' ? 'Ditanda dah bayar 💰' : 'Ditanda belum bayar'); }
function toggleDone(id){ const o = db.orders.find(x=>x.id===id); o.status = o.status==='siap' ? 'baru' : 'siap'; save(); render(); openOrder(id, o.status==='siap' ? 'ready' : undefined); toast(o.status==='siap' ? 'Pesanan siap ✅' : 'Ditanda belum siap'); }
function editOrder(id){
  const o = db.orders.find(x=>x.id===id);
  ui.draft = JSON.parse(JSON.stringify({customer_name:o.customer_name, phone:o.phone||'', items:o.items, pickup_date:o.pickup_date, pickup_time:o.pickup_time||'', delivery_or_pickup:o.delivery_or_pickup, payment_status:o.payment_status, notes:o.notes||''}));
  ui.editingId = id; ui.draftSource = 'edit'; ui.draftNote = ''; ui.draftText = o.source_text || '';
  closeSheet(); ui.view = 'baru'; render(); scrollToReview();
}
function deleteOrder(id){
  if(!ui.confirmDel){ ui.confirmDel = true; document.getElementById('delBtn').textContent = 'Tekan lagi untuk padam'; return; }
  db.orders = db.orders.filter(o => o.id !== id); save(); closeSheet(); render(); toast('Pesanan dipadam');
}

/* =========================================================
   VIEW: SENARAI BUAT (PREP)
   ========================================================= */
function parseIngredients(str){
  return String(str||'').split(';').map(s => s.trim()).filter(Boolean).map(s => {
    const m = s.match(/^(.*?)\s+([\d.]+)\s*(.*)$/);
    return m ? {name:m[1].trim(), qty:Number(m[2]), unit:m[3].trim()} : null;
  }).filter(Boolean);
}
function fmtQty(q, unit){
  if(unit === 'g' && q >= 1000) return (q/1000).toFixed(q%1000?1:0) + ' kg';
  if(unit === 'ml' && q >= 1000) return (q/1000).toFixed(q%1000?1:0) + ' liter';
  const r = Math.ceil(q * 10) / 10;
  return (Number.isInteger(r) ? r : r.toFixed(1)) + (unit ? ' ' + unit : '');
}
function viewPrep(){
  const days = [0,1,2].map(n => ({n, date: ymd(addDays(n)), label: ['Hari ini','Esok','Lusa'][n]}));
  const sel = days[ui.prepDay] || days[0];
  const orders = db.orders.filter(o => o.pickup_date === sel.date).sort((a,b)=>(a.pickup_time||'99').localeCompare(b.pickup_time||'99'));
  const agg = {};
  orders.forEach(o => o.items.forEach(i => { agg[i.name] = (agg[i.name]||0) + Number(i.quantity); }));
  const ingAgg = {};
  Object.entries(agg).forEach(([name, q]) => {
    const m = findMenu(name); if(!m) return;
    parseIngredients(m.ingredients).forEach(ing => {
      const k = ing.name.toLowerCase() + '|' + ing.unit;
      ingAgg[k] = ingAgg[k] || {name: ing.name, unit: ing.unit, qty: 0};
      ingAgg[k].qty += ing.qty * q / 10;
    });
  });
  const ings = Object.values(ingAgg).sort((a,b)=>a.name.localeCompare(b.name));
  const done = orders.filter(o=>o.status==='siap').length;
  return `
    <h2 class="title">Senarai Buat</h2>
    <p class="sub">Berapa banyak perlu dibuat & bahan yang diperlukan.</p>
    <div class="chips" style="margin-bottom:14px">${days.map(d => {
      const c = db.orders.filter(o=>o.pickup_date===d.date).length;
      return `<button class="chip ${ui.prepDay===d.n?'on':''}" onclick="ui.prepDay=${d.n};render()">${d.label} · ${fmtDateLong(d.date).split(', ')[1]}<span class="n">${c}</span></button>`; }).join('')}
    </div>
    ${!orders.length ? `<div class="card empty"><div class="big">🍃</div>Tiada pesanan untuk ${sel.label.toLowerCase()}. Boleh rehat!</div>` : `
    <section class="card">
      <div class="review-head"><h3>🍳 Perlu dibuat</h3><span class="small muted">${orders.length} pesanan</span></div>
      ${Object.entries(agg).map(([name,q]) => { const m = findMenu(name); return `
        <div class="prep-item"><div class="prep-qty">${q}</div><div><b>${esc(name)}</b><span class="small muted">${m ? m.unit : ''}</span></div></div>`; }).join('')}
    </section>
    ${ings.length ? `<section class="card">
      <div class="review-head"><h3>🛒 Anggaran bahan</h3><button class="btn sm ghost" onclick="copyText(prepText())">📋 Salin</button></div>
      ${ings.map(i => `<div class="ing"><span>${esc(i.name)}</span><b>${fmtQty(i.qty, i.unit)}</b></div>`).join('')}
      <p class="small muted" style="margin-top:8px">Anggaran berdasarkan resipi di tab Menu.</p>
    </section>` : ''}
    <section class="card">
      <div class="review-head"><h3>📦 Ikut pelanggan</h3><span class="small muted">${done}/${orders.length} siap</span></div>
      ${orders.map(o => `<div class="check">
        <div class="box ${o.status==='siap'?'on':''}" onclick="quickDone('${o.id}')">${o.status==='siap'?'✓':''}</div>
        <div style="flex:1"><b>${esc(o.customer_name)}</b> <span class="small muted">${o.pickup_time?fmtTime(o.pickup_time):''}</span><div class="small">${o.items.map(i=>i.quantity+' '+esc(i.name)).join(', ')}</div></div>
        <span class="tag ${o.payment_status==='dah bayar'?'paid':'unpaid'}">${o.payment_status==='dah bayar'?'Bayar':'Belum'}</span>
      </div>`).join('')}
    </section>`}
  `;
}
function prepText(){
  const sel = ymd(addDays(ui.prepDay));
  const orders = db.orders.filter(o => o.pickup_date === sel);
  const agg = {}; orders.forEach(o => o.items.forEach(i => agg[i.name] = (agg[i.name]||0) + Number(i.quantity)));
  return `Senarai buat — ${fmtDateLong(sel)}\n` + Object.entries(agg).map(([n,q]) => `• ${n}: ${q}`).join('\n');
}
function quickDone(id){ const o = db.orders.find(x=>x.id===id); o.status = o.status==='siap'?'baru':'siap'; save(); render(); }

/* =========================================================
   VIEW: RINGKASAN
   ========================================================= */
function viewRingkasan(){
  const days = [...Array(7)].map((_,i) => ymd(addDays(i-6)));
  const week = db.orders.filter(o => days.includes(o.pickup_date));
  const sales = week.reduce((a,o)=>a+orderTotal(o),0);
  const perDay = days.map(d => ({d, v: db.orders.filter(o=>o.pickup_date===d).reduce((a,o)=>a+orderTotal(o),0), c: db.orders.filter(o=>o.pickup_date===d).length}));
  const max = Math.max(1, ...perDay.map(x=>x.v));
  const itemQty = {}, itemRev = {};
  week.forEach(o => o.items.forEach(i => { itemQty[i.name]=(itemQty[i.name]||0)+Number(i.quantity); itemRev[i.name]=(itemRev[i.name]||0)+i.quantity*i.unit_price; }));
  const top = Object.entries(itemQty).sort((a,b)=>b[1]-a[1]);
  const topMax = Math.max(1, ...top.map(t=>t[1]));
  const busiest = perDay.slice().sort((a,b)=>b.c-a.c)[0];
  const unpaid = db.orders.filter(o=>o.payment_status!=='dah bayar');
  const unpaidAmt = unpaid.reduce((a,o)=>a+orderTotal(o),0);
  return `
    <h2 class="title">Ringkasan</h2>
    <p class="sub">7 hari terakhir (${fmtDateLong(days[0]).split(', ')[1]} – ${fmtDateLong(days[6]).split(', ')[1]})</p>
    <div class="stats">
      <div class="stat hl"><small>Jualan minggu ini</small><b>${rm(sales)}</b></div>
      <div class="stat"><small>Bilangan pesanan</small><b>${week.length}</b></div>
      <div class="stat"><small>Paling laris</small><b style="font-size:17px">${top[0] ? esc(top[0][0]) : '-'}</b></div>
      <div class="stat warn"><small>Belum dibayar</small><b>${rm(unpaidAmt)}</b></div>
    </div>
    <section class="card">
      <div class="review-head"><h3>Jualan harian</h3><span class="small muted">Hari paling sibuk: <b>${busiest && busiest.c ? DAYS[parseYmd(busiest.d).getDay()] : '-'}</b></span></div>
      <div class="chart">${perDay.map(x => `<div class="bar-col"><div class="bar ${x.d===todayYmd()?'today':''}" style="height:${Math.max(2, x.v/max*100)}%"><span>${x.v ? 'RM'+Math.round(x.v) : ''}</span></div><small>${DAYS_S[parseYmd(x.d).getDay()]}</small></div>`).join('')}</div>
    </section>
    <section class="card">
      <div class="review-head"><h3>Item paling laris</h3></div>
      ${top.length ? top.map(([n,q]) => `<div class="hbar"><div class="hbar-top"><span>${esc(n)}</span><span class="muted">${q} unit · ${rm(itemRev[n])}</span></div><div class="hbar-track"><div class="hbar-fill" style="width:${q/topMax*100}%"></div></div></div>`).join('') : '<p class="muted small">Belum ada data.</p>'}
    </section>
    <section class="card">
      <div class="review-head"><h3>Perlu kutip bayaran</h3><span class="tag unpaid">${unpaid.length} pesanan</span></div>
      ${unpaid.length ? unpaid.map(o => `<div class="check" style="align-items:center"><div style="flex:1"><b>${esc(o.customer_name)}</b><div class="small muted">${relDay(o.pickup_date)} · ${rm(orderTotal(o))}</div></div><button class="btn sm pink" onclick="openOrder('${o.id}','remind')">Ingatkan</button></div>`).join('') : '<p class="muted small">Semua dah bayar 🎉</p>'}
    </section>
  `;
}

/* =========================================================
   VIEW: MENU & TETAPAN
   ========================================================= */
function viewTetapan(){
  return `
    <h2 class="title">Menu & Tetapan</h2>
    <p class="sub">Kemas kini menu, harga dan sambungan AI.</p>
    <section class="card">
      <span class="label">Perniagaan</span>
      <label class="field"><span>Nama perniagaan</span><input type="text" value="${esc(db.businessName)}" onchange="db.businessName=this.value;save();renderChrome()"></label>
      <label class="field"><span>Maklumat bayaran (dalam mesej)</span><input type="text" value="${esc(db.bank)}" onchange="db.bank=this.value;save()"></label>
    </section>
    <section class="card">
      <div class="review-head"><h3>Menu</h3><button class="btn sm primary" onclick="addMenu()">+ Item</button></div>
      ${db.menu.map((m,i) => `
        <div class="menu-edit">
          <div class="grid3">
            <label class="field"><span>Nama</span><input type="text" value="${esc(m.name)}" onchange="updMenu(${i},'name',this.value)"></label>
            <label class="field"><span>Harga (RM)</span><input type="number" step="0.1" value="${m.price}" onchange="updMenu(${i},'price',Number(this.value))"></label>
            <label class="field"><span>Unit</span><input type="text" value="${esc(m.unit)}" onchange="updMenu(${i},'unit',this.value)"></label>
          </div>
          <details>
            <summary class="small" style="color:var(--pandan)">▸ Nama lain & resipi</summary>
            <label class="field" style="margin-top:8px"><span>Nama lain / loghat (asingkan dengan koma)</span><input type="text" value="${esc(m.aliases)}" onchange="updMenu(${i},'aliases',this.value)"></label>
            <label class="field"><span>Bahan untuk setiap 10 unit (cth: Tepung 250 g; Santan 200 ml)</span><input type="text" value="${esc(m.ingredients)}" onchange="updMenu(${i},'ingredients',this.value)"></label>
          </details>
          <button class="btn sm danger" style="margin-top:8px" onclick="delMenu(${i})">Buang item</button>
        </div>`).join('')}
    </section>
    <section class="card">
      <div class="review-head"><h3>✨ Sambungan AI</h3><span class="dot ${aiReady()?'on':''}"></span></div>
      <p class="small muted" style="margin-bottom:10px">Guna <b>/.netlify/functions/ilmu</b> (proksi selamat, key disimpan di server) atau endpoint ILMU terus. Jika kosong atau gagal, app guna pembaca pantas secara automatik.</p>
      <label class="field"><span>API URL</span><input type="text" id="aiUrl" value="${esc(db.ai.url)}" placeholder="https://…/v1/chat/completions"></label>
      <label class="field"><span>API Key</span><input type="password" id="aiKey" value="${esc(db.ai.key)}" placeholder="sk-…"></label>
      <label class="field"><span>Nama model</span><input type="text" id="aiModel" value="${esc(db.ai.model)}" placeholder="cth: ilmu-…"></label>
      <div class="row-btns"><button class="btn ghost" onclick="saveAi(true)">🧪 Uji</button><button class="btn primary" onclick="saveAi(false)">Simpan</button></div>
      <div id="aiTest" class="small" style="margin-top:10px"></div>
    </section>
    <section class="card">
      <span class="label">Data</span>
      <div class="row-btns"><button class="btn ghost" onclick="resetDemo()">↺ Reset data demo</button><button class="btn danger" onclick="clearAll()">Kosongkan pesanan</button></div>
      <p class="small muted" style="margin-top:8px">Semua data disimpan dalam telefon ini sahaja.</p>
    </section>
  `;
}
function updMenu(i, k, v){ db.menu[i][k] = v; save(); }
function addMenu(){ db.menu.push({id: uid(), name:'Item baru', price:1, unit:'biji', aliases:'', ingredients:''}); save(); render(); }
function delMenu(i){ db.menu.splice(i,1); save(); render(); toast('Item dibuang'); }
async function saveAi(test){
  db.ai.url = document.getElementById('aiUrl').value.trim();
  db.ai.key = document.getElementById('aiKey').value.trim();
  db.ai.model = document.getElementById('aiModel').value.trim();
  save();
  if(!test){ toast('Tetapan AI disimpan'); render(); return; }
  const out = document.getElementById('aiTest');
  out.innerHTML = '<span class="muted">Menguji sambungan…</span>';
  try {
    const r = await aiParse(SAMPLE_MSGS[1].text);
    out.innerHTML = `<span style="color:var(--pandan);font-weight:700">✓ Berjaya!</span> AI baca: ${r.items.map(i=>i.quantity+' '+esc(i.name)).join(', ')} · ${esc(r.pickup_date)}`;
  } catch(e){
    out.innerHTML = `<span style="color:var(--red);font-weight:700">✗ Gagal:</span> ${esc(e.message)}. Semak URL/key, atau pelayan mungkin menyekat akses terus dari browser (CORS).`;
  }
}
function resetDemo(){ const ai = db.ai; db = freshDb(); db.ai = ai; save(); ui.filter='semua'; render(); toast('Data demo dipulihkan'); }
function clearAll(){ db.orders = []; save(); render(); toast('Semua pesanan dikosongkan'); }

/* ---------- Start ---------- */
load();
render();
