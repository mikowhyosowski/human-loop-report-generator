import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { WorkCard } from './WorkCard';
import { useSessionStore, initialSessionState } from '../../store';

function metricValue(label: string): string {
  const labelEl = screen.getByText(label);
  const card = labelEl.parentElement;
  if (!card) throw new Error(`Brak karty dla ${label}`);
  const valueEl = card.querySelectorAll('p')[1];
  if (!valueEl?.textContent) throw new Error(`Brak wartości dla ${label}`);
  return valueEl.textContent;
}

describe('<WorkCard />', () => {
  beforeEach(() => {
    useSessionStore.setState({ ...initialSessionState, history: [] });
  });

  it('pokazuje puste metryki przed załadowaniem danych', () => {
    render(<WorkCard />);
    expect(screen.getByText('Karta pracy')).toBeInTheDocument();
    expect(metricValue('Pozycje razem')).toBe('0');
    expect(metricValue('Zatwierdzone')).toBe('0');
    expect(metricValue('Z wyjątkami')).toBe('0');
  });

  it('po loadDemo pokazuje liczbę pozycji i wyjątków', () => {
    useSessionStore.getState().loadDemo();
    render(<WorkCard />);
    const m = useSessionStore.getState().metrics();
    expect(metricValue('Pozycje razem')).toBe(String(m.totalItems));
    expect(metricValue('Z wyjątkami')).toBe(String(m.exceptionsCount));
    expect(screen.getByText('Czas automatu')).toBeInTheDocument();
    expect(screen.getByText('Czas człowieka')).toBeInTheDocument();
  });

  it('po zatwierdzeniu pozycji rośnie licznik zatwierdzonych', () => {
    useSessionStore.getState().loadDemo();
    const first = useSessionStore.getState().items[0];
    useSessionStore.getState().approveItem(first.id);
    render(<WorkCard />);
    expect(metricValue('Zatwierdzone')).toBe('1');
    expect(metricValue('Decyzje człowieka')).toBe('1');
  });
});
