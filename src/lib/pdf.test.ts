import { beforeEach, describe, expect, it, vi } from 'vitest';

const drawnTexts: string[] = [];

vi.mock('pdf-lib', () => {
  const fakeFont = {
    widthOfTextAtSize: (t: string, size: number) => t.length * size * 0.5,
  };
  const fakePage = {
    drawText: (t: string) => {
      drawnTexts.push(t);
    },
    drawLine: () => undefined,
  };
  const fakeDoc = {
    setTitle: vi.fn(),
    setAuthor: vi.fn(),
    setSubject: vi.fn(),
    setCreator: vi.fn(),
    embedFont: vi.fn(async () => fakeFont),
    addPage: vi.fn(() => fakePage),
    getPages: vi.fn(() => [fakePage]),
    save: vi.fn(async () => new Uint8Array([1, 2, 3])),
  };
  return {
    PDFDocument: { create: vi.fn(async () => fakeDoc) },
    StandardFonts: { Helvetica: 'Helvetica', HelveticaBold: 'HelveticaBold', Courier: 'Courier' },
    rgb: () => ({ r: 0, g: 0, b: 0 }),
  };
});

import { buildReportPdf } from './pdf';
import { useSessionStore, initialSessionState } from '../store';

describe('buildReportPdf (mock pdf-lib)', () => {
  beforeEach(() => {
    drawnTexts.length = 0;
    useSessionStore.setState({ ...initialSessionState, history: [] });
    useSessionStore.getState().loadDemo();
  });

  it('zwraca bajty PDF i rysuje nagłówek raportu', async () => {
    const state = useSessionStore.getState();
    const bytes = await buildReportPdf(state, state.metrics());
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(drawnTexts.some((t) => t.includes('RAPORT Z SESJI'))).toBe(true);
    expect(drawnTexts.some((t) => t.includes('Audit trail'))).toBe(true);
  });

  it('zawiera metryki karty pracy w treści PDF', async () => {
    const state = useSessionStore.getState();
    await buildReportPdf(state, state.metrics());
    expect(drawnTexts.some((t) => t.includes('Czas automatu'))).toBe(true);
    expect(drawnTexts.some((t) => t.includes('Czas człowieka'))).toBe(true);
  });
});
