/**
 * Wspólne stałe walidacji. Pełne schematy Zod per typ raportu żyją w `reportTypes.ts`
 * (nagłówki pliku są walidowane tam, wiersze — osobno na poziomie pozycji).
 */

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
