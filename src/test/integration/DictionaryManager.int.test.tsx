import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DictionaryManager } from '../../components/DictionaryManager';
import { API } from '../fakeBackend';
import { getToken, setupBackend } from '../render';

/**
 * Testy integracyjne: pełny komponent MFE + prawdziwy klient GraphQL (fetch) + fałszywy backend (MSW).
 */
describe('DictionaryManager (integration)', () => {
  it('lists, filters and selects dictionaries', async () => {
    const backend = setupBackend();
    backend.add({ code: 'Projects' }, { published: ['P1'] });
    backend.add({ code: 'Tasks', scopeKind: 'PROCESS' }, { draft: ['T1'] });
    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} title="Moje słowniki" />);

    expect(screen.getByRole('heading', { name: 'Moje słowniki' })).toBeInTheDocument();
    expect(await screen.findByText('Słownik Projects')).toBeInTheDocument();
    expect(screen.getByText('v1.0.0')).toBeInTheDocument();
    expect(screen.getByText('draft')).toBeInTheDocument();
    expect(screen.getByText('Wybierz słownik z listy.')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Szukaj słownika'), 'Tasks');
    await waitFor(() => expect(screen.queryByText('Słownik Projects')).not.toBeInTheDocument());

    await userEvent.click(screen.getByText('Słownik Tasks'));
    expect(await screen.findByRole('heading', { name: 'Słownik Tasks' })).toBeInTheDocument();
    expect(backend.lastAuthHeader).toBe('Bearer test-token');
  });

  it('creates dictionary, adds and edits entries, publishes and shows history', async () => {
    const backend = setupBackend();
    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} parentModuleId="app-1" />);
    expect(await screen.findByText('Brak słowników.')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Kod'), 'Statusy');
    await userEvent.type(screen.getByLabelText('Nazwa'), 'Statusy zgłoszeń');
    await userEvent.click(screen.getByRole('button', { name: 'Utwórz' }));

    expect(await screen.findByRole('heading', { name: 'Statusy zgłoszeń' })).toBeInTheDocument();
    expect(backend.dictionaries[0].summary.parentModuleId).toBe('app-1');
    // Pierwszy słownik aplikacji: jednorazowo pokazany token API.
    const secret = screen.getByRole('status', { name: 'Nowy token API' });
    expect((within(secret).getByLabelText('Wartość tokenu') as HTMLInputElement).value).toMatch(/^pretok-1\./);
    await userEvent.click(within(secret).getByRole('button', { name: 'Zamknij' }));
    expect(screen.queryByRole('status', { name: 'Nowy token API' })).not.toBeInTheDocument();
    expect(screen.getByText('Brak wpisów.')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Kod wpisu'), 'NEW');
    await userEvent.type(screen.getByLabelText('Etykieta'), 'Nowy');
    await userEvent.click(screen.getByRole('button', { name: 'Dodaj wpis' }));
    expect(await screen.findByText('Nowy')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Edytuj NEW' }));
    const label = screen.getByLabelText('Etykieta');
    await userEvent.clear(label);
    await userEvent.type(label, 'Nowe zgłoszenie');
    await userEvent.click(screen.getByRole('button', { name: 'Zapisz wpis' }));
    expect(await screen.findByText('Nowe zgłoszenie')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Publikuj' }));
    expect(await screen.findByText('Opublikowano wersję 1.0.0.')).toBeInTheDocument();

    const history = screen.getByRole('region', { name: 'Historia zmian' });
    expect(await within(history).findByText('Opublikowano wersję')).toBeInTheDocument();
    expect(within(history).getByText('v1.0.0')).toBeInTheDocument();
  });

  it('removes entry, publishes with chosen bump and discards draft', async () => {
    const backend = setupBackend();
    const d = backend.add({ code: 'Projects' }, { published: ['P1', 'P2'], draft: ['P1', 'P2'] });
    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} />);
    await userEvent.click(await screen.findByText('Słownik Projects'));

    expect(await screen.findByText('Wymagane podbicie: MINOR')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Usuń P2' }));
    await waitFor(() => expect(screen.queryByText('P2')).not.toBeInTheDocument());

    await userEvent.selectOptions(screen.getByLabelText('Poziom wersji'), 'MAJOR');
    await userEvent.click(screen.getByRole('button', { name: 'Publikuj' }));
    expect(await screen.findByText('Opublikowano wersję 2.0.0.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Edytuj P1' }));
    await userEvent.click(screen.getByRole('button', { name: 'Anuluj' }));
    await userEvent.click(screen.getByRole('button', { name: 'Usuń P1' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Odrzuć draft' }));
    expect(await screen.findByText('Odrzucono wersję roboczą.')).toBeInTheDocument();
    expect(d.draft).toBeNull();
  });

  it('shows server errors and respects rights, imported and read-only modes', async () => {
    const backend = setupBackend();
    backend.add({ code: 'ReadOnly' }, { published: ['A'], rights: [], owner: 'bob' });
    backend.add({ code: 'Imported', sourceType: 'IMPORTED' }, { published: ['A'], draft: ['A'] });
    const { unmount } = render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} />);

    await userEvent.click(await screen.findByText('Słownik ReadOnly'));
    expect(await screen.findByRole('heading', { name: 'Słownik ReadOnly' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edytuj A' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Historia zmian' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Dostęp' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByText('Słownik Imported'));
    expect(await screen.findByText('importowany')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dodaj wpis' })).not.toBeInTheDocument();

    backend.failNext = { operation: 'publishDraft', code: 'publish.no_changes', message: 'Draft nie zawiera zmian.' };
    await userEvent.click(screen.getByRole('button', { name: 'Publikuj' }));
    expect(await screen.findByText('Draft nie zawiera zmian.')).toBeInTheDocument();

    backend.failNext = { operation: 'createDictionary', code: 'forbidden', message: 'Brak uprawnień do tworzenia.' };
    await userEvent.type(screen.getByLabelText('Kod'), 'X');
    await userEvent.type(screen.getByLabelText('Nazwa'), 'Y');
    await userEvent.click(screen.getByRole('button', { name: 'Utwórz' }));
    expect(await screen.findByText('Brak uprawnień do tworzenia.')).toBeInTheDocument();
    unmount();

    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} readOnly />);
    expect(await screen.findByText('Słownik ReadOnly')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Nowy słownik' })).not.toBeInTheDocument();
  });

  it('handles list and details loading errors', async () => {
    const backend = setupBackend();
    backend.failNext = { code: 'x', message: 'Serwer niedostępny' };
    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} />);
    expect(await screen.findByText('Serwer niedostępny')).toBeInTheDocument();
  });
});
