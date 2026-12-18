import { z } from 'zod';

/**
 * Schematy Zod dla danych wejściowych.
 * Nagłówki CSV są walidowane na poziomie pliku, wiersze — na poziomie pozycji
 * (błąd wiersza nie odrzuca całego pliku, tylko flaguje wyjątek).
 */

export const csvHeadersSchema = z
  .array(z.string().min(1))
  .refine((headers) => headers.includes('name') && headers.includes('amount') && headers.includes('date'), {
    message: 'Wymagane kolumny: name, amount, date (opcjonalnie: currency, category).',
  });

export const invoiceRowSchema = z.object({
  name: z.string().trim().min(1, 'brak nazwy pozycji'),
  amount: z.coerce.number().finite(),
  currency: z
    .string()
    .trim()
    .length(3, 'waluta musi mieć 3 litery (np. PLN)')
    .optional()
    .or(z.literal('')),
  date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'data musi mieć format YYYY-MM-DD'),
  category: z.string().trim().optional(),
});

export type InvoiceRowInput = z.infer<typeof invoiceRowSchema>;

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
