export { cn } from '@human-loop/ui/utils';

export function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  // Revoke dopiero po chwili — synchroniczne zwolnienie URL potrafi przerwać pobieranie w części przeglądarek.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
