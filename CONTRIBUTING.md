# Contributing

Dzięki za zainteresowanie `human-loop-report-generator`! 🎉

## Zasady projektu (nienegocjowalne)

1. **Human-in-the-loop** — żadna decyzja biznesowa nie może być podejmowana wyłącznie przez automat.
2. **Audit trail** — każda akcja użytkownika i automatu ląduje w logu z timestampem UTC i aktorem.
3. **Local-first** — aplikacja nie może wysyłać danych na żaden serwer. Zero backendu w v1.
4. **Strict TypeScript** — zero `any`, wszystkie komponenty w 100% typowane.

## Jak zacząć

```bash
git clone https://github.com/mikowhyosowski/human-loop-report-generator.git
cd human-loop-report-generator
npm install
npm run dev
```

## Przed PR — checklist

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Wszystkie cztery komendy muszą przejść. Testy pisz w Vitest + React Testing Library (zobacz `src/**/*.test.ts(x)`).

## Konwencje commitów

Conventional Commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, `ci:`.

## Jak dodać nowy typ raportu

Typy raportów są rejestrowe (`src/lib/reportTypes.ts`) — `ReportTypeId` to otwarty `string`,
więc nie edytujesz żadnych unionów typów. Checklist:

1. `defineReportType({...})` na końcu `src/lib/reportTypes.ts`: `id` (a-z/0-9/myślnik), `label`,
   `icon`, `requiredHeaders` + `optionalHeaders`, `amountLabel`, `highAmountThreshold`,
   `sampleFile`, schemat Zod `rowSchema`, `normalize` (dla typowych przypadków użyj
   `simpleNormalize({ name, amount, date, category, ... })`) i `demoRows`.
2. Próbka `public/samples/<id>.csv` (zawierająca celowo kilka wyjątków: duplikat, ujemna
   kwota, data w przyszłości, zła data, puste pole).
3. Testy w `src/lib/reportTypes.test.ts` — `registerReportType` pilnuje formatu i unikalności id,
   a testy kompletności konfiguracji (próbka, nagłówki w `demoRows`).
4. Wiersz w tabeli typów w `README.md` i aktualizacja `SPEC.md`.

Po tej jednej rejestracji typ działa w pickerze, walidacji CSV, demo data, historii i eksporcie.

Można też zarejestrować typ w runtime: `registerReportType(config)` (rzuca przy duplikacie id).

## Zgłaszanie błędów / propozycje

Użyj issue templates w `.github/ISSUE_TEMPLATE/` — bug report albo feature request.
