# UI Design

**Figma file:** https://www.figma.com/design/3uMtER01uverKqgW8lyqF1

It holds 7 phone screens (390 × 844) built from local components: Button, Tag, App Header, Bottom Nav, Order Card and 19 icons. All colours are Figma variables in the *Pesanan Colors* collection.

## Principles

- **Built for one real, non-technical user.** The interface is in Bahasa Melayu, uses big touch targets (44 px or more), and has one main action per screen.
- **Local and warm.** The palette is pandan green, kuih pink and santan cream, and the logo is a stack of kuih lapis layers.
- **Status at a glance.** Red means unpaid, green means paid, blue means done. Colour is never the only signal, since every status tag also has a text label.

## Tokens

| Token | Hex | Use |
|---|---|---|
| pandan | `#2E7D4F` | Primary actions, header, paid |
| pandanDark | `#1F5C39` | Text on light green |
| pandanLight | `#E4F2E9` | Paid tag, totals |
| cream | `#FFF8EC` | App background |
| pink | `#C93F6E` | New-order button, reminders |
| pinkLight | `#FCE6EE` | AI tag, prep quantities |
| yellow | `#F2B33D` | "Tanda siap" button, charts |
| red | `#B0283C` | Unpaid |
| ink | `#1F2A24` | Body text |
| muted | `#56655B` | Secondary text (passes 4.5:1 contrast on cream and white) |

**Type:** Plus Jakarta Sans. Titles are 22/800, card titles 15/800, body 14–15/500–600, labels 12/600.
**Radius:** 18 px for cards, 14 px for buttons, 12 px for inputs, 999 px for tags and chips.
**Shadow:** "Card/Soft shadow", two layers: 0 1 2 at 5% and 0 8 22 at 8%.

## Screens

1. **Pesanan Baru**: paste a message, use the example chips, tap "Baca Pesanan"
2. **Semak Pesanan**: review and edit the order the AI read
3. **Senarai Pesanan**: order cards grouped by day, with filters
4. **Butiran & Mesej WhatsApp**: order details, mark paid or done, message templates
5. **Senarai Buat**: quantities to make, ingredients, checklist by customer
6. **Ringkasan**: sales, daily chart, best sellers, unpaid reminders
7. **Menu & Tetapan**: menu with dialect nicknames, and the ILMU connection
