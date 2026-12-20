# SPEC.md — human-loop-report-generator

## 1. Cel i filozofia projektu

`human-loop-report-generator` to lokalne narzędzie (100% client-side, bez backendu), które
pokazuje, jak wygląda uczciwa automatyzacja pracy biurowej:

- **Human-in-the-loop** — automat generuje *szkic* raportu i wykrywa wyjątki, ale każda
  pozycja musi przejść przez **bramkę decyzyjną człowieka** (Zatwierdź / Odrzuć).
  Maszyna nie podejmuje decyzji sama.
- **Audit trail** — każda akcja (upload, wygenerowanie szkicu, zatwierdzenie, odrzucenie,
  eksport PDF) jest zapisywana w pełnym dzienniku audytowym z timestampem (UTC + lokalny),
  aktorem i uzasadnieniem. Ślad jest niekasowalny w ramach sesji i eksportowany do PDF.
- **Rozliczanie za efekt, nie za godziny** — Karta pracy (Work Card) mierzy osobno
  *czas automatu* i *czas człowieka*, dzięki czemu widać realny efekt automatyzacji.
- **Local-first / dane lokalne** — wszystko dzieje się w przeglądarce. Żadne dane nie
  opuszczają maszyny użytkownika: brak serwera, brak chmury, brak wysyłki. Stan można
  wyczyścić jednym kliknięciem.

Filozofia nawiązuje do manifestu **niedlaciebiepracuj.pl**: technologia ma odciążać
człowieka od powtarzalnej pracy, a nie go zastępować — człowiek zostaje w pętli jako
ostateczny decydent, z pełnym śladem tego, co zostało zautomatyzowane, a co zatwierdzone.

## 2. Główne funkcjonalności

1. **Upload CSV** — drag & drop lub wybór pliku `.csv` z danymi do weryfikacji.
   Wbudowane typy raportów (rejestr w `src/lib/reportTypes.ts`): faktury (`invoices`),
   opisy produktów (`products`), stany magazynowe (`stock`), wydatki pracownicze (`expenses`),
   ewidencja czasu (`timesheets`), zamówienia (`orders`). Nowy typ = jedna rejestracja
   `defineReportType(...)` + próbka CSV w `public/samples/` — bez zmiany typów TS
   (`ReportTypeId` to otwarty `string`). Parsowanie przez PapaParse, walidacja nagłówków per typ.
2. **Automatyczne generowanie szkicu raportu + wykrywanie wyjątków** — heurystyki
   wykrywają anomalie (brakujące pola, kwoty poniżej/ponad progów, duplikaty, daty
   w przyszłości). Każda pozycja dostaje status `pending` i ewentualne flagi wyjątków.
3. **Approval Queue** — kolejka zatwierdzeń z przyciskami **Zatwierdź** / **Odrzuć**
   dla każdej pozycji (oraz akcje zbiorcze). Odrzucenie wymaga (opcjonalnego) komentarza.
4. **Work Card** — karta pracy z metrykami sesji:
   - liczba pozycji (razem / zatwierdzone / odrzucone / oczekujące),
   - czas automatu (parsowanie + generowanie szkicu, ms),
   - czas człowieka (suma czasu od pierwszego przeglądu do ostatniej decyzji),
   - liczba zatwierdzeń, liczba odrzuceń, % automatycznie wykrytych wyjątków.
5. **Audit Log** — pełny dziennik z timestampami (ISO 8601 UTC), typem zdarzenia,
   aktorem (`automat` / `człowiek`), szczegółami i opcjonalnym komentarzem.
6. **Eksport PDF** — raport PDF (pdf-lib) zawierający podsumowanie sesji, tabelę pozycji
   z decyzjami oraz pełny audit trail. Generowany lokalnie w przeglądarce.
7. **Local-first** — brak backendu; stan w Zustand (+ opcjonalnie `localStorage`
   persistence sesji roboczej). Przycisk „Wyczyść dane" usuwa wszystko lokalnie.

## 3. Stack technologiczny

| Warstwa | Technologia |
| --- | --- |
| Framework | React 18+ (Vite, TypeScript strict) |
| Stan | Zustand |
| CSV | PapaParse |
| PDF | pdf-lib |
| Stylowanie | Tailwind CSS |
| Ikony | inline SVG (bez dodatkowych zależności) |
| Jakość | `tsc -b` przy buildzie, ESLint (flat config) |

Bez zbędnych zależności — tylko powyższe + devowe (vite, typescript, tailwind, eslint).

## 4. Struktura folderów

```
human-loop-report-generator/
├── public/
│   ├── sample-data.csv          # legacy próbka
│   └── samples/                 # próbki CSV per typ raportu (invoices, products, stock,
│                                #   expenses, timesheets, orders — patrz reportTypes.ts)
├── src/
│   ├── components/
│   │   ├── UploadZone.tsx       # drag & drop / wybór CSV
│   │   ├── WorkCard.tsx         # metryki sesji (liczby, czasy)
│   │   ├── ApprovalQueue.tsx    # kolejka pozycji z Zatwierdź/Odrzuć
│   │   ├── AuditLog.tsx         # dziennik audytowy
│   │   ├── ReportPreview.tsx    # podgląd raportu + eksport PDF
│   │   └── ui.tsx               # wspólne komponenty (przyciski, badge, karta)
│   ├── lib/
│   │   ├── csv.ts               # parsowanie + walidacja CSV (PapaParse)
│   │   ├── draft.ts             # generowanie szkicu + wykrywanie wyjątków
│   │   ├── audit.ts             # helper do logowania zdarzeń
│   │   ├── pdf.ts               # generowanie raportu PDF (pdf-lib)
│   │   └── time.ts              # formatowanie czasu / pomiar czasu człowieka
│   ├── store/
│   │   └── useSessionStore.ts   # Zustand: stan sesji, pozycje, audit log, akcje
│   ├── types/
│   │   └── index.ts             # model danych (patrz §5)
│   ├── data/
│   │   └── sample.ts            # dane przykładowe wbudowane (fallback demo)
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css                # Tailwind + style bazowe
├── SPEC.md
├── README.md
├── LICENSE                      # MIT
├── .gitignore
├── package.json
├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
├── vite.config.ts
├── tailwind.config.js / postcss.config.js
└── eslint.config.js
```

## 5. Model danych (TypeScript)

```ts
type Actor = 'automat' | 'człowiek';

type RowStatus = 'pending' | 'approved' | 'rejected';

interface CsvRow {
  id: string;            // stabilne ID wiersza (hash lub kolejny)
  raw: Record<string, string>; // oryginalne dane
  fields: {
    name: string;        // nazwa pozycji / kontrahent
    amount: number;      // kwota
    currency: string;    // waluta
    date: string;        // ISO date
    category?: string;
  };
}

type ExceptionFlag =
  | 'MISSING_FIELD'      // brak wymaganych danych
  | 'NEGATIVE_AMOUNT'    // kwota ujemna
  | 'HIGH_AMOUNT'        // kwota powyżej progu (domyślnie 10 000)
  | 'FUTURE_DATE'        // data w przyszłości
  | 'DUPLICATE'          // duplikat (ta sama nazwa + kwota)
  | 'INVALID_DATE';

interface WorkItem {
  id: string;
  row: CsvRow;
  status: RowStatus;
  exceptions: ExceptionFlag[];
  decision?: {
    at: string;            // ISO timestamp decyzji
    comment?: string;    // komentarz przy odrzuceniu / zatwierdzeniu
  };
  reviewedAt?: string;   // pierwszy przegląd przez człowieka
}

interface AuditEvent {
  id: string;
  at: string;              // ISO 8601 UTC
  actor: Actor;
  action: AuditAction;
  details: string;        // czytelny opis
  itemId?: string;         // której pozycji dotyczy
}

type AuditAction =
  | 'session.started'
  | 'csv.uploaded'
  | 'csv.parse.error'
  | 'draft.generated'
  | 'exceptions.detected'
  | 'item.reviewed'
  | 'item.approved'
  | 'item.rejected'
  | 'queue.approved_all'
  | 'report.exported'
  | 'session.completed'
  | 'session.cleared';

interface WorkMetrics {
  totalItems: number;
  approved: number;
  rejected: number;
  pending: number;
  exceptionsCount: number;
  automationMs: number;    // czas pracy automatu (parse + draft)
  humanMs: number;         // czas człowieka (od pierwszego review do ostatniej decyzji)
}

interface SessionState {
  phase: 'idle' | 'ready' | 'reviewing' | 'done';
  items: WorkItem[];
  auditLog: AuditEvent[];
  startedAt?: string;
  firstReviewAt?: string;
  lastDecisionAt?: string;
  automationMs: number;
  sourceFileName?: string;
  reportType: ReportTypeId;   // otwarty string — dostępne id definiuje rejestr
                              // w src/lib/reportTypes.ts (defineReportType);
                              // nieznane id → fallback do typu domyślnego (getReportType)
}

// Konfiguracja typu raportu (rejestr w src/lib/reportTypes.ts):
interface ReportTypeConfig {
  id: ReportTypeId;
  label: string;               // nazwa w pickerze
  description: string;
  icon: string;
  requiredHeaders: string[];   // walidacja nagłówków CSV
  optionalHeaders: string[];
  amountLabel: string;         // etykieta kwoty w UI ("Kwota" / "Godziny" / ...)
  highAmountThreshold: number; // próg wyjątku HIGH_AMOUNT per typ
  sampleFile: string;          // próbka CSV do pobrania
  rowSchema: ZodTypeAny;       // walidacja pojedynczego wiersza
  normalize: (raw, id, parseIssues) => CsvRow; // mapowanie kolumn → wspólne pola
  demoRows: Record<string, string>[];          // dane demo
}
```

## 6. User flow

1. **Start** — ekran powitalny z opisem filozofii + `UploadZone` (lub „Wczytaj dane demo”).
2. **Upload CSV** — użytkownik wrzuca plik; PapaParse parsuje dane, waliduje nagłówki
   zgodnie z wybranym typem raportu (np. faktury: `name,amount,currency,date[,category]`;
   zamówienia: `order_id,customer,amount,currency,date[,status]` — pełna tabela w README).
   Błąd → `csv.parse.error` w audit logu.
3. **Szkic automatu** — `draft.ts` mierzy czas, generuje `WorkItem[]` z wykrytymi
   wyjątkami; zdarzenia `draft.generated` / `exceptions.detected` lądują w audit logu.
4. **Work Card** — pokazuje metryki: liczba pozycji, czas automatu, czas człowieka (liczony
   na żywo od pierwszego `reviewedAt`).
5. **Approval Queue** — lista pozycji z flagami wyjątków; przyciski **Zatwierdź** /
   **Odrzuć** (odrzucenie z opcjonalnym komentarzem). Każda decyzja = zdarzenie audytowe.
   Akcje zbiorcze: „Zatwierdź wszystkie bez wyjątków”.
6. **Audit Log** — przewijalna lista wszystkich zdarzeń z timestampami.
7. **Eksport PDF** — przycisk generuje raport PDF: podsumowanie, metryki, tabela pozycji
   z decyzjami + pełny audit trail. Zdarzenie `report.exported` w logu.
8. **Koniec / reset** — „Wyczyść dane” zeruje stan lokalny (`session.cleared`).

## 7. Kryteria akceptacji

- [ ] `npm install && npm run dev` uruchamia aplikację bez błędów.
- [ ] Upload CSV (drag & drop i klik) parsuje dane; błędny plik pokazuje komunikat
      i wpis `csv.parse.error` w audit logu.
- [ ] Szkic raportu generuje się automatycznie z wykrytymi wyjątkami (co najmniej:
      `HIGH_AMOUNT`, `DUPLICATE`, `MISSING_FIELD`, `FUTURE_DATE`).
- [ ] Każda pozycja wymaga ręcznej decyzji — Zatwierdź / Odrzuć; stan `pending`
      blokuje eksport PDF zbiorczy dopóki nie zostanie rozstrzygnięty (lub eksport
      oznacza pozycje jako nierozstrzygnięte — do ustalenia w UI, domyślnie: eksport
      możliwy, pending oznaczone jako „oczekujące”).
- [ ] Work Card pokazuje: liczbę pozycji, czas automatu, czas człowieka (aktualizowany
      na żywo), liczbę zatwierdzeń i odrzuceń.
- [ ] Audit Log rejestruje każdą akcję z timestampem UTC, aktorem i opisem;
      log jest tylko do odczytu (brak możliwości edycji/usunięcia pojedynczych wpisów).
- [ ] PDF zawiera podsumowanie + metryki + tabelę pozycji + pełny audit trail
      i pobiera się lokalnie przez przeglądarkę.
- [ ] Aplikacja nie wykonuje żadnych żądań sieciowych (poza assety dev serwera);
      działa offline po załadowaniu; dane nie opuszczają przeglądarki.
- [ ] `npm run build` przechodzi (`tsc -b && vite build`), `npm run lint` bez błędów.
- [ ] Kod typowany (strict TS), commity konwencjonalne, README z instrukcją,
      licencja MIT.

## 8. Poza zakresem (v1)

- Backend / API / baza danych (celowo — local-first).
- Logowanie użytkowników, multi-user, role.
- Edycja pojedynczych wierszy CSV w UI.
- Integracje zewnętrzne (księgowość, e-mail).
