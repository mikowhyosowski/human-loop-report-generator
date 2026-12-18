export function formatAmount(amount: number, currency: string): string {
  if (!Number.isFinite(amount)) return '—';
  return `${amount.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}
