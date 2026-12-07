# Architecture

## Overview

Pesanan is a static, mobile-first web app with one optional serverless function. There's no backend database: the seller's data stays on her phone.

```mermaid
flowchart LR
  A[Customer WhatsApp message] -->|seller pastes| B[Pesanan Baru screen]
  B --> C{ILMU configured?}
  C -- yes --> D[/.netlify/functions/ilmu/]
  D --> E[ILMU API]
  E -->|JSON order| F[normalizeOrder]
  C -- no / error --> G[fallbackParse - parser.js]
  G --> F
  F --> H[Semak pesanan - editable review]
  H -->|Simpan| I[(localStorage)]
  I --> J[Senarai Pesanan]
  I --> K[Senarai Buat - prep list]
  I --> L[Ringkasan - summary]
  J --> M[WhatsApp message via wa.me]
```

## Modules

| File | Responsibility |
|---|---|
| `js/parser.js` | Pure, DOM-free functions: tokenising Malay text, matching menu items and dialect nicknames, finding quantities, resolving relative dates and times, payment status, customer name and phone. Exported for Node tests. |
| `js/app.js` | App state, persistence, rendering of the 5 views, the ILMU client (`aiParse`), normalising AI output, and WhatsApp message templates. |
| `css/styles.css` | Design tokens (CSS variables) and component styles. |
| `netlify/functions/ilmu.js` | Server proxy: adds the secret key, whitelists the request fields, limits size, returns ILMU's response. |

## Data model (localStorage key `pesanan_app_v2`)

```json
{
  "businessName": "Dapur Mak Cik Rohani",
  "bank": "Maybank 1234 5678 9012 (Rohani bt Ali)",
  "menu": [
    { "id": "m1", "name": "Kuih Lapis", "price": 0.8, "unit": "ketul",
      "aliases": "lapis, lapih", "ingredients": "Tepung beras 120 g; Santan 300 ml" }
  ],
  "orders": [
    { "id": "…", "customer_name": "Mek Yah", "phone": "0193344556",
      "items": [{ "name": "Karipap", "quantity": 30, "unit_price": 1.0 }],
      "pickup_date": "2026-12-09", "pickup_time": "09:00",
      "delivery_or_pickup": "ambil", "payment_status": "dah bayar",
      "status": "baru", "notes": "", "source": "ai", "source_text": "…", "created_at": 0 }
  ],
  "ai": { "url": "/.netlify/functions/ilmu", "key": "", "model": "" }
}
```

`ingredients` are given **per 10 units**. The prep list scales them by the total quantity ordered for the day.

## AI parsing

1. `buildSystemPrompt()` gives ILMU today's date, the live menu with prices and nicknames, a dialect glossary, and a strict JSON schema.
2. `aiParse()` sends an OpenAI-style chat-completions request (temperature 0, 25 s timeout).
3. `normalizeOrder()` takes the JSON out of the reply, matches item names to the menu, fills in prices from the menu (not the model), and checks the date, time and payment fields.
4. Whatever is read, the seller **reviews and can edit** the order before saving.

## Fallback parser (`fallbackParse`)

This rule-based parser keeps the app usable offline or when the API fails:
- **Items:** matches the longest menu name or nickname first (`kuih lapih` before `lapih`).
- **Quantities:** looks up to 3 tokens before or after the item, skipping unit words (`ketul`, `bijik`, `bks`, …). It works out once per message whether numbers come *before* or *after* item names, so `lapis 20 karipap 10` and `20 lapis, 10 karipap` are both read correctly.
- **Dates:** `esok/esoq/besok`, `lusa`, `hari ni`, Malay day names, and `dd/mm`.
- **Times:** `pukul/pkl/jam N` plus `pagi/ptg/tgh/mlm`; just `ptg` means 5pm and just `pagi` means 9am.
- **Payment:** `dah/doh/sudah + tf/transfer/bayar`, unless negated with `nanti/belum`.
- **Name:** `nama (saya|ambo) X`, a trailing `- X` signature, or `ni Kak X`.

## Design decisions

- **No backend database.** Customer phone numbers and orders never leave the seller's phone. This keeps the privacy risk small and means there's nothing to run or pay for.
- **The human stays in the loop.** The AI suggests and the seller confirms. A wrong order costs her real money, so nothing is saved without her review.
- **Prices come from the menu, not the AI**, so totals can't be invented.
- **Local dates, not UTC.** `ymd()` uses local time, so orders placed between midnight and 8am in Malaysia don't land on the wrong day. A unit test covers this.
