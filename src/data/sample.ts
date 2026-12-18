import type { CsvRow } from '../types';
import { parseCsvRows } from '../lib/draft';

const DEMO_CSV = [
  { name: 'Faktura FV/2026/014 — księgowość', amount: '2450.00', currency: 'PLN', date: '2026-06-30', category: 'księgowość' },
  { name: 'Faktura FV/2026/015 — księgowość', amount: '2450.00', currency: 'PLN', date: '2026-07-01', category: 'księgowość' },
  { name: 'Licencja oprogramowania — czerwiec', amount: '899.99', currency: 'PLN', date: '2026-06-15', category: 'IT' },
  { name: 'Usługa marketingowa — kampania Q3', amount: '12500.00', currency: 'PLN', date: '2026-07-05', category: 'marketing' },
  { name: 'Zwrot kosztów podróży', amount: '-320.50', currency: 'PLN', date: '2026-06-20', category: 'podróże' },
  { name: 'Faktura za hosting', amount: '149.00', currency: 'PLN', date: '2027-01-10', category: 'IT' },
  { name: 'Brak opisu pozycji', amount: '', currency: 'PLN', date: '2026-06-28', category: '' },
  { name: 'Usługa konsultingowa', amount: '7800.00', currency: 'EUR', date: 'nie-data', category: 'konsulting' },
];

export function demoRows(): CsvRow[] {
  return parseCsvRows(DEMO_CSV, 'demo');
}
