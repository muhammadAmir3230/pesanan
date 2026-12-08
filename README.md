# 🧁 Pesanan — AI Order Assistant for Home Food Sellers

[![tests](https://github.com/muhammadAmir3230/pesanan/actions/workflows/test.yml/badge.svg)](https://github.com/muhammadAmir3230/pesanan/actions/workflows/test.yml)
![license](https://img.shields.io/badge/license-MIT-green)
![built for](https://img.shields.io/badge/ILMUcode-Jom%20Bina%20Hackathon%202026-2E7D4F)

> **ILMUcode: Jom Bina Hackathon 2026** · Team [TEAM NAME] · Universiti Teknologi Malaysia

**Pesanan** turns messy WhatsApp order messages written in Malay, texting short forms, or even Kelantan dialect into clean, organised orders for a small home food business. We built it for one real person, **[REAL USER NAME]**, who sells [kuih / nasi kerabu / …] from home in [TOWN].

| | |
|---|---|
| 🔗 **Live app** | https://pesanan-ilmu.netlify.app |
| 🎥 **Demo video** | [PASTE YOUTUBE LINK] |
| 🎨 **UI design (Figma)** | https://www.figma.com/design/3uMtER01uverKqgW8lyqF1 |

<p align="center">
  <img src="docs/screenshots/1-pesanan-baru.png" width="200" alt="Paste a WhatsApp message">
  <img src="docs/screenshots/2-semak-pesanan.png" width="200" alt="AI-read order ready to review">
  <img src="docs/screenshots/3-senarai.png" width="200" alt="Order board">
  <img src="docs/screenshots/4-butiran-whatsapp.png" width="200" alt="WhatsApp confirmation message">
</p>

---

## 😩 The problem

[REAL USER NAME] takes every order through WhatsApp. A typical message looks like this:

> *"Assalamualaikum kak, ambo nok kirim karipap 30 bijik ngan kuih lapih 20, ambik pagi lusa. Doh tf doh."*

Before Pesanan, she copied every order into a notebook by hand. Orders got lost in long chats, totals were worked out by hand (and sometimes wrong), she had to scroll back to find **who hadn't paid**, and she worked out how much to cook late at night.

## 💡 The solution

| Before | With Pesanan |
|---|---|
| Copy messages into a book | Paste the message, and the AI reads it in seconds |
| Mental maths for totals | Totals calculated automatically from her menu prices |
| Forgetting who hasn't paid | Red "Belum bayar" tags + one-tap polite reminder |
| Guessing how much to cook | Daily prep list ("Esok: 50 karipap, 30 kuih koci") with ingredients |
| Typing confirmations one by one | Ready-made Malay WhatsApp messages, opened straight in WhatsApp |

## ✨ Features

1. **AI order reader.** Understands Bahasa Melayu, short forms (`nk`, `ngan`, `ptg`, `tf`) and Kelantan dialect (`ambo`, `nok`, `bijik`, `lapih`, `doh`), and turns *esok / lusa / hari Jumaat* into real dates.
2. **Review before saving.** Every field can be edited, so the seller stays in control.
3. **Order board.** Orders are grouped into *Hari ini / Esok / Akan datang*, with filters for unpaid and unfinished orders.
4. **WhatsApp messages.** An order confirmation, a polite payment reminder and an "order ready" message, opened directly through `wa.me`.
5. **Senarai Buat (prep list).** The total quantity of each item for a day, plus an ingredient estimate from her own recipes.
6. **Ringkasan (summary).** Weekly sales, a daily chart, best sellers, and who still owes money.
7. **Her menu, her words.** Each menu item stores local nicknames (*lapih* = Kuih Lapis), so the app matches how her customers actually write.
8. **Never stuck.** If the AI can't be reached, a built-in rule-based Malay parser takes over.

## 🇲🇾 How ILMU is used

Each customer message is sent to **ILMU** with a system prompt that includes:
- today's date (to resolve *esok / lusa / hari Jumaat*),
- the seller's live menu with prices and dialect nicknames,
- a glossary of Malay short forms and Kelantan dialect words,
- a strict JSON output schema.

ILMU returns structured JSON (customer, items, quantities, pickup date and time, delivery or pickup, payment status, notes). The app matches it to the menu and shows it for review. The request goes through a **server-side proxy** (`netlify/functions/ilmu.js`), so the API key never reaches the browser.

**Why ILMU:** our user's customers write in local dialect and slang. A Malaysian sovereign model that understands how Malaysians actually text is the right fit for this.

[ADD: which ILMU model you used, and how you used ILMUcode during the build.]

## 🧑‍🍳 Living it: real usage

- **Real user:** [REAL USER NAME], [relationship, e.g. my aunt]
- **Tested on:** [DATE], with [N] real orders from her WhatsApp
- **Her feedback:** "[QUOTE IN HER OWN WORDS]"
- **What we changed after watching her use it:** [e.g. added a dialect nickname, bigger buttons]

---

## 🏗️ Project structure

```
pesanan/
├── index.html                 # App shell
├── css/styles.css             # Design tokens + components (pandan / cream / kuih palette)
├── js/
│   ├── parser.js              # Pure functions: Malay/dialect order parser, date helpers (unit-tested)
│   └── app.js                 # UI, state (localStorage), ILMU client, WhatsApp messages
├── netlify/functions/ilmu.js  # Secure server proxy to the ILMU API (keeps the key secret, avoids CORS)
├── netlify.toml               # Deploy config + security headers
├── tests/parser.test.js       # Unit tests (node:test, no dependencies)
├── .github/workflows/test.yml # CI: runs tests on every push
├── docs/
│   ├── ARCHITECTURE.md        # How it works, data model, design decisions
│   ├── DESIGN.md              # UI design system + Figma file
│   ├── DEMO_SCRIPT.md         # 2-minute demo video script + submission text
│   └── screenshots/
├── .env.example               # Server environment variables (no real keys)
├── CHANGELOG.md
└── LICENSE (MIT)
```

## 🚀 Getting started

**Requirements:** a modern browser. Node 18+ only if you want to run the tests or the local proxy.

```bash
git clone https://github.com/muhammadAmir3230/pesanan.git
cd pesanan
npm start            # serves the app at http://localhost:3000
npm test             # runs the parser unit tests
```

The app also works if you just open `index.html` in Chrome. No build step is needed.

### Connect ILMU

**Option A: secure proxy (recommended for the live demo)**
1. Deploy to Netlify (below) and set `ILMU_API_URL`, `ILMU_API_KEY` and optionally `ILMU_MODEL` in *Site settings → Environment variables*.
2. In the app, open **Menu → Sambungan AI**, set the API URL to `/.netlify/functions/ilmu`, leave the key empty, and tap **Uji**.

**Option B: direct (local testing only).** Enter the ILMU endpoint, key and model in **Menu → Sambungan AI**. The key is stored only in that browser.

### Deploy

```bash
npm i -g netlify-cli
netlify deploy --prod      # publish = ".", functions = "netlify/functions"
```
Or connect the GitHub repo in the Netlify dashboard. GitHub Pages also works for the static app, but without the proxy.

## 🔒 Privacy & security

- Orders are stored **only on the seller's phone** (`localStorage`). There is no database and no customer data on any server.
- The ILMU key lives in server environment variables and is never committed (`.env` is git-ignored).
- The proxy forwards only the expected fields and rejects oversized requests.
- All user text is escaped before being rendered.

## 🧪 Testing

`npm test` runs the parser tests against real-style messages: standard Malay, short forms, Kelantan dialect, delivery and notes, number-before-item lists, local-date handling, and unknown items. CI runs them on every push.

## 🔭 What's next

- Read order screenshots and voice notes, not just text
- A shared order board for sellers who cook with family members
- A monthly sales report for SME grant and microloan applications

## 👥 Team

| Name | Role |
|---|---|
| Amir Redzuan | Product, AI integration, UI design |
| [TEAMMATE NAME] | [ROLE] |

Faculty of Artificial Intelligence, Universiti Teknologi Malaysia · Licensed under [MIT](LICENSE).
