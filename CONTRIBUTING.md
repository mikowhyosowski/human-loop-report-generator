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

## Zgłaszanie błędów / propozycje

Użyj issue templates w `.github/ISSUE_TEMPLATE/` — bug report albo feature request.
