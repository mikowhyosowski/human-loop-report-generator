import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApprovalQueue } from './ApprovalQueue';
import { useSessionStore, initialSessionState } from '../../store';

function seed() {
  useSessionStore.setState({ ...initialSessionState, history: [] });
  useSessionStore.getState().loadDemo();
}

describe('<ApprovalQueue />', () => {
  beforeEach(seed);

  it('renderuje wszystkie pozycje z przyciskami Zatwierdź/Odrzuć', () => {
    render(<ApprovalQueue />);
    const s = useSessionStore.getState();
    expect(screen.getByText('Kolejka zatwierdzeń')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Zatwierdź' })).toHaveLength(s.items.length);
    expect(screen.getAllByRole('button', { name: 'Odrzuć' })).toHaveLength(s.items.length);
  });

  it('kliknięcie Zatwierdź zatwierdza pozycję w store i pokazuje badge', async () => {
    const user = userEvent.setup();
    render(<ApprovalQueue />);
    await user.click(screen.getAllByRole('button', { name: 'Zatwierdź' })[0]);
    expect(useSessionStore.getState().items.some((i) => i.status === 'approved')).toBe(true);
    expect(screen.getByText('zatwierdzona')).toBeInTheDocument();
  });

  it('filtr „tylko z wyjątkami” zawęża listę', async () => {
    render(<ApprovalQueue />);
    const s = useSessionStore.getState();
    const withExceptions = s.items.filter((i) => i.exceptions.length > 0).length;
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Zatwierdź' })).toHaveLength(withExceptions),
    );
  });

  it('filtr statusu „odrzucone” na startcie pokazuje pusty stan', async () => {
    const user = userEvent.setup();
    render(<ApprovalQueue />);
    await user.selectOptions(screen.getByLabelText('Filtr statusu'), 'rejected');
    expect(screen.getByText(/Brak pozycji spełniających filtr/i)).toBeInTheDocument();
  });

  it('wyszukiwarka filtruje po nazwie', async () => {
    render(<ApprovalQueue />);
    fireEvent.change(screen.getByLabelText('Szukaj po nazwie'), { target: { value: 'hosting' } });
    const list = screen.getByRole('list');
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(1));
    expect(within(list).getByText(/hosting/i)).toBeInTheDocument();
  });

  it('przycisk zbiorczy zatwierdza pozycje bez wyjątków', async () => {
    const user = userEvent.setup();
    render(<ApprovalQueue />);
    await user.click(screen.getByRole('button', { name: /Zatwierdź wszystkie bez wyjątków/ }));
    const s = useSessionStore.getState();
    const clean = s.items.filter((i) => i.exceptions.length === 0);
    expect(clean.every((i) => i.status === 'approved')).toBe(true);
  });
});
