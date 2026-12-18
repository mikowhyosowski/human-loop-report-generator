# human-loop-report-generator

[![CI](https://github.com/mikowhyosowski/human-loop-report-generator/actions/workflows/ci.yml/badge.svg)](https://github.com/mikowhyosowski/human-loop-report-generator/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue.svg)]()
[![Tests](https://img.shields.io/badge/tests-Vitest%20%2B%20RTL-8A2BE2.svg)]()

**Automat przygotowuje raport. Człowiek podejmuje decyzję. Każda decyzja zostaje w śladzie audytowym.**

Lokalne (100% client-side) narzędzie open-source: wrzucasz CSV z pozycjami do weryfikacji, **automat generuje
szkic raportu i wykrywa wyjątki**, a każda pozycja przechodzi przez **bramkę decyzyjną człowieka**
(Zatwierdź / Odrzuć). Całość kończy się **raportem PDF / CSV / JSON z pełnym audit trail** — bez backendu,
bez chmury, bez wysyłki danych.

> **Live demo:** _placeholder — https://human-loop-report-generator.vercel.app_ (deploy przez
> `.github/workflows/deploy.yml`, wymaga sekretów `VERCEL_TOKEN` / `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID`)

## Screenshoty (prawdziwe, z buildu produkcyjnego)

> Wygenerowane automatycznie skryptem [`scripts/screenshot.mjs`](scripts/screenshot.mjs) (Playwright + headless
> Chrome przeciw `vite preview`): `npm run build && npm run preview & node scripts/screenshot.mjs`

**Ekran startowy** — wybór typu raportu (Faktury / Opisy produktów / Stany magazynowe) + drag & drop CSV:

![Ekran startowy](docs/screenshot-hero.png)

**Workspace po załadowaniu demo** — Karta pracy z metrykami i wykresami, kolejka zatwierdzeń z wyjątkami
(„data w przyszłości”, „zła data”, „kwota > 10 000”, „kwota ujemna”), jedna pozycja zatwierdzona, jedna odrzucona
z komentarzem, toasty i audit log na żywo:

![Workspace](docs/screenshot-workspace.png)

**Dark mode** (przełącznik w headerze: jasny / ciemny / systemowy):

![Dark mode](docs/screenshot-dark.png)

## Filozofia (human-in-the-loop)

Projekt nawiązuje do manifestu **niedlaciebiepracuj.pl**: technologia ma odciążać człowieka od powtarzalnej
pracy, nie go zastępować.

- 🧭 **Human-in-the-loop** — żadna pozycja nie zostaje zatwierdzona bez decyzji człowieka.
- 🧾 **Audit trail** — każda akcja ma timestamp UTC, aktora i opis; eksportowana razem z raportem.
- 💶 **Rozliczenie za efekt** — karta pracy pokazuje osobno czas automatu i czas człowieka.
- 🏠 **Local-first** — zero requestów na serwer; dane żyją tylko w przeglądarce (i opcjonalnie w
  localStorage jako historia sesji). Działa offline po pierwszym załadowaniu (PWA).

## Pętla AI (AI loop) — jak działa automatyzacja z bramką człowieka

```
CSV ──▶ [AUTOMAT: parsowanie + Zod, szkic raportu, wykrycie wyjątków]
          │  (czas automatu mierzony)
          ▼
   KOLEJKA ZATWIERDZEŃ ── filtr/sort/edycja szkicu ──▶ decyzja CZŁOWIEKA: Zatwierdź / Odrzuć
          ▲                                                          │ (czas człowieka mierzony)
          │                                                          ▼
          └────────── AUDIT LOG (append-only: timestamp UTC + aktor + akcja + opis)
                                                                       │
                                                                       ▼
                                              EKSPORT: PDF (raport + pełny audit trail) / CSV / JSON
```

Gwarancje pętli (sprawdzalne w kodzie i testach):

1. **Automat nigdy nie podejmuje decyzji** — `draft.ts` tylko generuje szkic i flaguje wyjątki; status pozycji
   zmienia wyłącznie akcja człowieka (`approveItem` / `rejectItem` w store, z testem „nie można zdecydować dwa
   razy o tej samej pozycji”).
2. **Audit trail jest append-only** — `auditLog` tylko dopisuje zdarzenia (regresja po audycie: nowa sesja nie
   wymazuje historii); eksport PDF/CSV/JSON zawiera pełny log.
3. **Edycja szkicu też zostawia ślad** — `item.edited` w logu + przeliczenie wyjątków (flaga `DUPLICATE`
   przetrwa edycję).
4. **Wszystko lokalnie** — stan w Zustand, historia w localStorage, PDF generowany w przeglądarce (pdf-lib),
   zero requestów sieciowych; PWA działa offline.
5. **Twarde liczby zamiast obietnic** — Karta pracy mierzy czas automatu vs czas człowieka na żywo
   (`useMetrics`), a testy (36/36) pilnują logiki decyzji.

## Szybki start

```bash
git clone https://github.com/mikowhyosowski/human-loop-report-generator.git
cd human-loop-report-generator
npm install
npm run dev
```

Otwórz http://localhost:5173 → wybierz typ raportu → **„Wczytaj dane demo”** albo przeciągnij własny CSV
(przykłady w [`public/samples/`](public/samples/): `invoices.csv`, `products.csv`, `stock.csv`).

```bash
npm run build     # tsc -b && vite build → dist/
npm run lint      # eslint
npm run typecheck # tsc -b
npm test          # vitest (RTL)
npm run coverage  # vitest + coverage v8 (progi w vitest.config.ts)
npm run preview   # podgląd buildu produkcyjnego
```

## Typy raportów i format CSV

| Typ | Wymagane kolumny | Opcjonalne | Przykład |
| --- | --- | --- | --- |
| 🧾 Faktury | `name, amount, currency, date` | `category` | [invoices.csv](public/samples/invoices.csv) |
| 📦 Opisy produktów | `sku, name, price, currency` | `category, updated` | [products.csv](public/samples/products.csv) |
| 🏬 Stany magazynowe | `sku, name, quantity, warehouse` | `updated` | [stock.csv](public/samples/stock.csv) |

Walidacja wejścia odbywa się przez **Zod** (nagłówki pliku + każdy wiersz osobno — błędny wiersz nie odrzuca
całego pliku, tylko dostaje wyjątek `MISSING_FIELD` / `INVALID_DATE`).

Wykrywane wyjątki: `MISSING_FIELD` · `NEGATIVE_AMOUNT` · `HIGH_AMOUNT` (próg zależny od typu raportu) ·
`FUTURE_DATE` · `INVALID_DATE` · `DUPLICATE`.

## Architektura

```
src/
├── features/           # upload (UploadZone, ReportTypePicker), approval (ApprovalQueue),
│                       # workcard (WorkCard + wykresy), reports (AuditLog, ExportBar, HistoryDialog)
├── components/         # ErrorBoundary, Toaster, ThemeToggle + ui/ (Button, Card, Badge, Dialog, Skeleton)
├── hooks/              # useMetrics (żywe metryki), useTheme (dark mode)
├── lib/                # csv (PapaParse), draft (wyjątki), schemas (Zod), reportTypes, pdf (pdf-lib),
│                       # export (CSV/JSON), audit, storage (historia), utils
├── store/              # useSessionStore (Zustand), toastStore
├── types/              # model danych (strict TS, zero any)
└── test/               # setup Vitest + RTL
packages/
└── human-loop-ui/     # współdzielone, presentational components (ApprovalTable, WorkCardView, AuditLogView) + Storybook
```

- **Stan:** Zustand (`useSessionStore`), toasty w osobnym store; historia sesji w `localStorage`.
- **Błędy:** `ErrorBoundary` + toast notifications na każdą akcję (sukces/błąd/info).
- **UI:** własne prymitywy w `components/ui`, Tailwind v4 (dark mode przez klasę `.dark` + preferencja
  systemowa), Framer Motion (mikro-animacje), Recharts (wykresy w Karcie pracy).
- **Offline:** `vite-plugin-pwa` — po pierwszym załadowaniu aplikacja działa offline.
- **Testy:** Vitest + React Testing Library, coverage v8 z progami.

## Roadmap

- [ ] Więcej typów raportów (np. zamówienia, przelewy bankowe)
- [ ] Konfigurowalne progi wyjątków per raport
- [ ] Eksport HTML raportu
- [ ] i18n (EN obok PL)
- [ ] Storybook dla wszystkich komponentów z `packages/`

## Contributing

Zobacz [CONTRIBUTING.md](./CONTRIBUTING.md). Pull requesty z checklistą, issue templates w `.github/ISSUE_TEMPLATE/`.

## Licencja

[MIT](./LICENSE) — © 2026 Mikowhy Osowski
