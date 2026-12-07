# Changelog

## [1.0.0] — 2026-12-08 · Hackathon submission

### Added
- AI order reader using ILMU (Malay, short forms, Kelantan dialect), returning JSON
- Rule-based offline fallback parser with unit tests
- Editable review step before saving
- Order board with day groups and filters
- WhatsApp confirmation, payment-reminder and order-ready messages (`wa.me`)
- Prep list with ingredient estimates from per-item recipes
- Weekly summary: sales, daily chart, best sellers, unpaid list
- Menu editor with dialect nicknames, and ILMU connection settings with a test button
- Secure Netlify proxy for the ILMU API (`/.netlify/functions/ilmu`)
- 7-screen Figma design with a component library and colour variables
- CI workflow running the tests on every push

### Fixed
- Dates now use local time instead of UTC, so late-night orders land on the right day
