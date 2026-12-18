import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import type { SessionState, WorkMetrics } from '../types';
import { formatTimestamp } from './audit';
import { formatDuration } from './time';
import { HIGH_AMOUNT_THRESHOLD } from './draft';

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const LINE_H = 16;

function wrap(text: string, font: PDFFont, size: number, maxW: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (font.widthOfTextAtSize(candidate, size) <= maxW) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

export async function buildReportPdf(state: SessionState, metrics: WorkMetrics): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Raport z sesji — human-loop-report-generator');
  doc.setAuthor('human-loop-report-generator (local-first)');
  doc.setSubject('Raport human-in-the-loop z pełnym audit trail');
  doc.setCreator('human-loop-report-generator');

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await doc.embedFont(StandardFonts.Courier);

  let page = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN) {
      page = doc.addPage([PAGE_W, PAGE_H]);
      y = PAGE_H - MARGIN;
    }
  };

  const text = (t: string, size: number, f: PDFFont = font, color = rgb(0.1, 0.1, 0.15), indent = 0) => {
    ensureSpace(LINE_H);
    page.drawText(t, { x: MARGIN + indent, y: y - size, size, font: f, color });
    y -= LINE_H;
  };

  const heading = (t: string, size = 14) => {
    ensureSpace(LINE_H * 2);
    y -= LINE_H * 0.5;
    text(t, size, fontBold, rgb(0.05, 0.2, 0.45));
  };

  const hr = () => {
    ensureSpace(10);
    page.drawLine({
      start: { x: MARGIN, y: y + 4 },
      end: { x: PAGE_W - MARGIN, y: y + 4 },
      thickness: 0.7,
      color: rgb(0.8, 0.83, 0.88),
    });
    y -= 6;
  };

  // --- Strona tytułowa / podsumowanie ---
  text('RAPORT Z SESJI — HUMAN-IN-THE-LOOP', 18, fontBold, rgb(0.05, 0.2, 0.45));
  text('human-loop-report-generator · 100% local-first (bez backendu, bez chmury)', 9, font, rgb(0.4, 0.42, 0.48));
  y -= 6;
  hr();

  heading('1. Podsumowanie sesji', 13);
  text(`Źródło danych: ${state.sourceFileName ?? '—'}`, 10);
  text(`Rozpoczęcie sesji: ${state.startedAt ? formatTimestamp(state.startedAt) : '—'}`, 10);
  text(`Faza: ${state.phase}`, 10);
  text(`Automatyzacja: szkic + wykrywanie wyjątków (próg kwoty > ${HIGH_AMOUNT_THRESHOLD.toLocaleString('pl-PL')})`, 10);
  y -= 4;

  heading('2. Metryki (Karta pracy)', 13);
  text(`Pozycje razem:            ${metrics.totalItems}`, 10, fontMono);
  text(`Zatwierdzone (człowiek):  ${metrics.approved}`, 10, fontMono, rgb(0.05, 0.45, 0.2));
  text(`Odrzucone (człowiek):     ${metrics.rejected}`, 10, fontMono, rgb(0.7, 0.1, 0.1));
  text(`Oczekujące:               ${metrics.pending}`, 10, fontMono, rgb(0.6, 0.45, 0.05));
  text(`Pozycje z wyjątkami:      ${metrics.exceptionsCount}`, 10, fontMono);
  text(`Czas automatu:            ${formatDuration(metrics.automationMs)}`, 10, fontMono);
  text(`Czas człowieka:            ${formatDuration(metrics.humanMs)}`, 10, fontMono);
  const ratio = metrics.humanMs > 0 ? metrics.automationMs / metrics.humanMs : null;
  text(
    `Stosunek czas automatu / czas człowieka: ${ratio === null ? '—' : `${ratio.toFixed(3)} (automat ${ratio >= 1 ? 'szybszy' : 'wolniejszy'} od człowieka)`}`,
    10,
    fontMono,
  );
  y -= 4;

  // --- Tabela pozycji ---
  heading('3. Pozycje i decyzje człowieka', 13);
  const cols = [
    { label: 'ID', x: MARGIN, w: 90 },
    { label: 'Nazwa', x: MARGIN + 92, w: 190 },
    { label: 'Kwota', x: MARGIN + 284, w: 80 },
    { label: 'Data', x: MARGIN + 366, w: 70 },
    { label: 'Wyjątki', x: MARGIN + 438, w: 80 },
    { label: 'Decyzja', x: MARGIN + 520, w: 60 },
  ];
  ensureSpace(LINE_H * 2);
  for (const c of cols) text(c.label.toUpperCase(), 7.5, fontBold, rgb(0.35, 0.37, 0.42), c.x - MARGIN);
  hr();

  const statusLabel = (s: string) => (s === 'approved' ? 'ZATWIERDZONA' : s === 'rejected' ? 'ODRZUCONA' : 'OCZEKUJE');
  const statusColor = (s: string) =>
    s === 'approved' ? rgb(0.05, 0.45, 0.2) : s === 'rejected' ? rgb(0.7, 0.1, 0.1) : rgb(0.6, 0.45, 0.05);

  for (const item of state.items) {
    const name = item.row.fields.name || '(brak nazwy)';
    const amount = Number.isFinite(item.row.fields.amount)
      ? `${item.row.fields.amount.toLocaleString('pl-PL', { minimumFractionDigits: 2 })} ${item.row.fields.currency}`
      : '—';
    const exc = item.exceptions.length > 0 ? item.exceptions.join(', ') : '—';
    const nameLines = wrap(name, font, 8, cols[1].w);
    const excLines = wrap(exc, font, 8, cols[4].w);
    const needed = Math.max(nameLines.length, excLines.length, 1) * 11 + 6;
    ensureSpace(needed);

    const rowY = y;
    text(item.id.replace(/^.*-row-/, '#'), 8, fontMono, rgb(0.35, 0.37, 0.42), cols[0].x - MARGIN);
    nameLines.forEach((ln, i) => {
      page.drawText(ln, { x: cols[1].x, y: rowY - 8 - i * 11, size: 8, font, color: rgb(0.1, 0.1, 0.15) });
    });
    text(amount, 8, fontMono, rgb(0.1, 0.1, 0.15), cols[2].x - MARGIN);
    text(item.row.fields.date || '—', 8, fontMono, rgb(0.1, 0.1, 0.15), cols[3].x - MARGIN);
    excLines.forEach((ln, i) => {
      page.drawText(ln, { x: cols[4].x, y: rowY - 8 - i * 11, size: 8, font, color: rgb(0.7, 0.1, 0.1) });
    });
    page.drawText(statusLabel(item.status), { x: cols[5].x, y: rowY - 8, size: 7, font: fontBold, color: statusColor(item.status) });
    y -= needed;
    page.drawLine({
      start: { x: MARGIN, y: y + 4 },
      end: { x: PAGE_W - MARGIN, y: y + 4 },
      thickness: 0.3,
      color: rgb(0.88, 0.9, 0.92),
    });
  }
  y -= 8;

  // --- Audit trail ---
  heading('4. Audit trail (pełny dziennik zdarzeń)', 13);
  text('Każde zdarzenie: timestamp UTC, aktor (automat / człowiek), akcja, opis. Dziennik tylko do odczytu.', 8.5, font, rgb(0.4, 0.42, 0.48));
  hr();
  for (const evt of state.auditLog) {
    const line1 = `${formatTimestamp(evt.at)}  [${evt.actor.toUpperCase()}]  ${evt.action}`;
    const needed = 11 + wrap(evt.details, font, 8, PAGE_W - 2 * MARGIN - 150).length * 11 + 4;
    ensureSpace(needed);
    text(line1, 8, fontMono, evt.actor === 'automat' ? rgb(0.05, 0.2, 0.45) : rgb(0.1, 0.1, 0.15));
    for (const ln of wrap(evt.details, font, 8, PAGE_W - 2 * MARGIN - 20)) {
      ensureSpace(11);
      page.drawText(ln, { x: MARGIN + 20, y: y - 8, size: 8, font, color: rgb(0.3, 0.32, 0.38) });
      y -= 11;
    }
    y -= 4;
  }

  // --- Stopka na każdej stronie ---
  const pages = doc.getPages();
  for (const p of pages) {
    p.drawText(`human-loop-report-generator · strona ${doc.getPages().indexOf(p) + 1}/${pages.length} · dane lokalne, wygenerowano ${formatTimestamp(new Date().toISOString())}`, {
      x: MARGIN,
      y: 24,
      size: 7,
      font,
      color: rgb(0.55, 0.57, 0.62),
    });
  }

  return doc.save();
}
