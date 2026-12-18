# human-loop-report-generator

**Automat przygotowuje raport. Człowiek podejmuje decyzję. Każda decyzja zostaje w śladzie audytowym.**

Lokalne (100% client-side) narzędzie open-source pokazujące uczciwą automatyzację pracy biurowej:
wrzucasz CSV z pozycjami do weryfikacji (faktury, produkty), **automat generuje szkic raportu i wykrywa
wyjątki**, a każda pozycja przechodzi przez **bramkę decyzyjną człowieka** (Zatwierdź / Odrzuć).
Całość kończy się **raportiem PDF z pełnym audit trail** — podsumowaniem, metrykami i dziennikiem zdarzeń.

> **Filozofia (nawiązanie do niedlaciebiepracuj.pl):** technologia ma odciążać człowieka od powtarzalnej
> pracy, nie go zastępować. Human-in-the-loop, twardy audit trail, rozliczanie za efekt (czas automatu vs
> czas człowieka) i local-first — **żadne dane nie opuszczają przeglądarki** (bez backendu, bez chmury).

## Screenshoty (opisowo)

1. **Ekran startowy** — hero z trzema kartami filozofii (Human-in-the-loop / Audit trail / Rozliczenie za
   efekt) oraz strefa drag & drop na plik CSV z przyciskiem „Wczytaj dane demo".
2. **Workspace** — po lewej **Karta pracy** z kafelkami metryk (pozycje razem, zatwierdzone, odrzucone,
   oczekujące, z wyjątkami, czas automatu, czas człowieka liczony na żywo, stosunek automat/człowiek);
   po prawej **Kolejka zatwierdzeń** — każda pozycja z badge'ami wyjątków (kwota > 10 000, duplikat, data
   w przyszłości…) i przyciskami **Zatwierdź / Odrzuć** (odrzucenie z opcjonalnym komentarzem inline).
3. **Audit log** — lista zdarzeń od najnowszego: timestamp UTC, badge aktora (`automat` / `człowiek`), akcja
   i opis. Tylko do odczytu.
4. **Eksport PDF** — przycisk „Eksportuj raport PDF” generuje lokalnie raport: podsumowanie sesji, metryki
   Karty pracy, tabelę pozycji z decyzjami oraz pełny audit trail (paginacja A4, stopka na każdej stronie).

## Szybki start

```bash
git clone https://github.com/mikowhyosowski/human-loop-report-generator.git
cd human-loop-report-generator
npm install
npm run dev
```

Otwórz http://localhost:5173 — kliknij **„Wczytaj dane demo”** albo przeciągnij własny plik CSV
(przykład: `public/sample-data.csv`).

Inne komendy:

```bash
npm run build   # tsc -b && vite build → dist/
npm run lint    # eslint
npm run preview # podgląd buildu produkcyjnego
```

## Format CSV

Wymagane nagłówki (wielkość liter nieistotna, spacje ignorowane):

```csv
name,amount,currency,date,category
Faktura FV/2026/014,2450.00,PLN,2026-06-30,księgowość
```

| kolumna | opis |
| --- | --- |
| `name` | nazwa pozycji / kontrahent |
| `amount` | kwota (kropka lub przecinek) |
| `currency` | np. PLN, EUR |
| `date` | `YYYY-MM-DD` |
| `category` | opcjonalna kategoria |

## Wykrywane wyjątki (automat)

`MISSING_FIELD` (brak nazwy/kwoty) · `NEGATIVE_AMOUNT` · `HIGH_AMOUNT` (kwota > 10 000) ·
`FUTURE_DATE` · `INVALID_DATE` · `DUPLICATE` (taka sama nazwa + kwota)

## Flow użytkownika

```
Upload CSV → szkic automatu + wyjątki → Karta pracy (metryki live)
→ Kolejka zatwierdzeń (Zatwierdź / Odrzuć) → Audit log
→ Eksport PDF (podsumowanie + pozycje + audit trail) → Wyczyść dane
```

## Stack

React 18 + TypeScript · Vite · Zustand · PapaParse · pdf-lib · Tailwind CSS v4 · ESLint (flat config)

## Struktura

```
src/
├── components/   # UploadZone, WorkCard, ApprovalQueue, AuditLog, ui
├── lib/          # csv (PapaParse), draft (wyjątki), pdf (pdf-lib), audit, time, useMetrics
├── store/        # useSessionStore (Zustand)
├── types/        # model danych
└── data/         # dane demo
```

Szczegółowa specyfikacja: [`SPEC.md`](./SPEC.md).

## Prywatność / local-first

Aplikacja nie wykonuje żadnych żądań sieciowych poza assetami dev-serwera. Stan żyje tylko w pamięci
przeglądarki (Zustand) — przycisk **„Wyczyść dane”** natychmiast go usuwa. PDF generowany jest lokalnie.

## Licencja

[MIT](./LICENSE)
