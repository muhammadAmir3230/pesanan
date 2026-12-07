const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../js/parser.js');

const MENU = [
  { name: 'Kuih Lapis', price: 0.8, unit: 'ketul', aliases: 'lapis, lapih, kuih lapih' },
  { name: 'Karipap',    price: 1.0, unit: 'biji',  aliases: 'kari pap, epok, karipak' },
  { name: 'Seri Muka',  price: 1.2, unit: 'ketul', aliases: 'serimuka, sri muka' },
  { name: 'Nasi Kerabu',price: 7.0, unit: 'bungkus', aliases: 'kerabu, nasik kerabu' }
];
const qty = (o, name) => (o.items.find(i => i.name === name) || {}).quantity;

test('standard Malay message', () => {
  const o = P.fallbackParse('Assalamualaikum kak, saya nak tempah 30 ketul kuih lapis dan 20 biji karipap untuk hari Jumaat pukul 4 petang. Nanti saya transfer ya. Nama saya Farah, 0123344556', MENU);
  assert.equal(qty(o, 'Kuih Lapis'), 30);
  assert.equal(qty(o, 'Karipap'), 20);
  assert.equal(o.pickup_time, '16:00');
  assert.equal(o.payment_status, 'belum bayar');
  assert.equal(o.customer_name, 'Farah');
  assert.equal(o.phone, '0123344556');
  const [y, m, d] = o.pickup_date.split('-').map(Number);
  assert.equal(new Date(y, m - 1, d).getDay(), 5); // next Friday
});

test('short forms, number after item, signature name', () => {
  const o = P.fallbackParse('kak nk kuih lapis 20 ketul ngan karipap 10, ambik esok ptg. nnti sy tf. - Kak Ani', MENU);
  assert.equal(qty(o, 'Kuih Lapis'), 20);
  assert.equal(qty(o, 'Karipap'), 10);
  assert.equal(o.pickup_date, P.ymd(P.addDays(1)));
  assert.equal(o.pickup_time, '17:00');
  assert.equal(o.payment_status, 'belum bayar');
  assert.equal(o.customer_name, 'Kak Ani');
});

test('Kelantan dialect: ambo, nok, bijik, lapih, doh tf', () => {
  const o = P.fallbackParse('Assalamualaikum kak, ambo nok kirim karipap 30 bijik ngan kuih lapih 20, ambik pagi lusa. Doh tf doh. Nama ambo Mek Yah', MENU);
  assert.equal(qty(o, 'Karipap'), 30);
  assert.equal(qty(o, 'Kuih Lapis'), 20);
  assert.equal(o.pickup_date, P.ymd(P.addDays(2)));
  assert.equal(o.pickup_time, '09:00');
  assert.equal(o.payment_status, 'dah bayar');
  assert.equal(o.customer_name, 'Mek Yah');
});

test('delivery and notes', () => {
  const o = P.fallbackParse('nasi kerabu 5 bungkus, tolong hantar tgh hari esok, sambal asing', MENU);
  assert.equal(qty(o, 'Nasi Kerabu'), 5);
  assert.equal(o.delivery_or_pickup, 'hantar');
  assert.equal(o.pickup_time, '12:30');
  assert.match(o.notes, /sambal asing/i);
});

test('numbers before items in a list', () => {
  const o = P.fallbackParse('20 seri muka, 10 karipap', MENU);
  assert.equal(qty(o, 'Seri Muka'), 20);
  assert.equal(qty(o, 'Karipap'), 10);
});

test('ymd uses local date, not UTC', () => {
  const d = new Date(2026, 11, 8, 0, 30); // 8 Dec 00:30 local
  assert.equal(P.ymd(d), '2026-12-08');
});

test('unknown items are ignored, not invented', () => {
  const o = P.fallbackParse('nak beli 3 kek coklat', MENU);
  assert.equal(o.items.length, 0);
});
