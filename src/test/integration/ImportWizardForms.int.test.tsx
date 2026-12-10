import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiProvider } from '../../api/ApiContext';
import { DictionaryManager } from '../../components/DictionaryManager';
import { ImportWizard } from '../../components/ImportWizard';
import { API } from '../fakeBackend';
import { getToken, setupBackend } from '../render';

function renderWizard(onConfigured = vi.fn(), onCancel = vi.fn()) {
  render(
    <ApiProvider apiBaseUrl={API} getAccessToken={getToken}>
      <ImportWizard onConfigured={onConfigured} onCancel={onCancel} />
    </ApiProvider>,
  );
  return { onConfigured, onCancel };
}

const next = () => userEvent.click(screen.getByRole('button', { name: 'Dalej' }));
const back = () => userEvent.click(screen.getByRole('button', { name: 'Wstecz' }));

async function replace(label: string | RegExp, value: string) {
  const field = screen.getByLabelText(label) as HTMLInputElement | HTMLTextAreaElement;
  // Zaznacza dotychczasową wartość i nadpisuje ją – bez pośredniego pustego pola.
  await userEvent.type(field, value, { initialSelectionStart: 0, initialSelectionEnd: field.value.length });
}

describe('ImportWizard – pola formularzy (integration)', () => {
  it('saves full HTTP configuration, mapping, schedule and publish mode for a process', async () => {
    const backend = setupBackend();
    backend.importModules = [{ id: 'app-1', name: 'CRM', subModules: [{ id: 'proc-1', name: 'Leady' }] }];
    const { onConfigured } = renderWizard();

    // Krok 1: przełączenie dostawcy tam i z powrotem.
    await userEvent.click(screen.getByLabelText('MS SQL (baza danych)'));
    await userEvent.click(screen.getByLabelText('HTTP API (JSON)'));
    await next();

    // Krok 2: aplikacja i proces z listy, po drodze powrót do zakresu globalnego.
    await userEvent.click(screen.getByLabelText('Aplikacja i proces'));
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: /Aplikacja/ }), 'app-1');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /Proces/ }), 'proc-1');
    await userEvent.click(screen.getByLabelText('Globalny'));
    expect(screen.queryByRole('combobox', { name: /Proces/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Aplikacja i proces'));
    await next();

    // Krok 3: wszystkie pola HTTP i mapowania.
    await userEvent.type(screen.getByLabelText(/^URL/), 'https://ext/api');
    await replace(/Ścieżka do tablicy/, 'data.items');
    await userEvent.type(screen.getByLabelText(/Nagłówki/), 'Authorization: Bearer x{Enter}bez-dwukropka');
    await replace('Pole kodu', 'key');
    await replace('Pole etykiety', 'title');
    await userEvent.type(screen.getByLabelText('Pole opisu (opcjonalne)'), 'desc');
    await userEvent.type(screen.getByLabelText('Pole kodu rodzica (opcjonalne)'), 'parent');
    await next();

    // Krok 4 → 5 i zapis z harmonogramem oraz automatyczną publikacją.
    await next();
    await userEvent.type(screen.getByLabelText('Kod słownika'), 'LEADS');
    await userEvent.type(screen.getByLabelText('Nazwa'), 'Leady');
    await replace(/Harmonogram/, '*/15 * * * *');
    await userEvent.selectOptions(screen.getByLabelText(/Tryb publikacji/), 'AUTO_PUBLISH');
    await userEvent.click(screen.getByRole('button', { name: 'Zapisz konfigurację' }));

    await waitFor(() => expect(onConfigured).toHaveBeenCalledTimes(1));
    const source = backend.importSources[0];
    expect(source).toMatchObject({ providerType: 'http-json', cronExpression: '*/15 * * * *', publishMode: 'AUTO_PUBLISH' });
    expect(JSON.parse(source.configurationJson)).toEqual({
      url: 'https://ext/api',
      itemsPath: 'data.items',
      headers: { Authorization: 'Bearer x' },
    });
    expect(JSON.parse(source.mappingJson)).toEqual({ code: 'key', label: 'title', description: 'desc', parentCode: 'parent' });
    const created = backend.dictionaries.find((d) => d.summary.code === 'LEADS')!;
    expect(created.summary).toMatchObject({ parentModuleId: 'app-1', moduleId: 'proc-1', scopeKind: 'PROCESS' });
  });

  it('saves full SQL configuration with free-text process GUID', async () => {
    const backend = setupBackend();
    renderWizard();

    await userEvent.click(screen.getByLabelText('MS SQL (baza danych)'));
    await next();
    await userEvent.click(screen.getByLabelText('Aplikacja i proces'));
    await userEvent.type(await screen.findByLabelText('Identyfikator aplikacji (GUID)'), 'app-x');
    await userEvent.type(screen.getByLabelText('Identyfikator procesu (GUID)'), 'proc-x');
    await next();

    await userEvent.type(screen.getByLabelText('Connection string'), 'Server=.;Database=D');
    await replace('Zapytanie SQL', 'SELECT k, l FROM t');
    await userEvent.clear(screen.getByLabelText('Timeout (s)')); // pusta/niepoprawna wartość → domyślne 30
    expect(screen.getByLabelText('Timeout (s)')).toHaveValue(30);
    await replace('Timeout (s)', '90');
    await replace('Kolumna kodu', 'k');
    await replace('Kolumna etykiety', 'l');
    await userEvent.type(screen.getByLabelText('Kolumna opisu (opcjonalne)'), 'd');
    await userEvent.type(screen.getByLabelText('Kolumna kodu rodzica (opcjonalne)'), 'p');
    await next();
    await next();
    await userEvent.type(screen.getByLabelText('Kod słownika'), 'SQL2');
    await userEvent.type(screen.getByLabelText('Nazwa'), 'SQL dwa');
    await userEvent.click(screen.getByRole('button', { name: 'Zapisz konfigurację' }));

    await waitFor(() => expect(backend.importSources).toHaveLength(1));
    expect(JSON.parse(backend.importSources[0].configurationJson)).toEqual({
      connectionString: 'Server=.;Database=D',
      query: 'SELECT k, l FROM t',
      commandTimeoutSeconds: 90,
    });
    expect(JSON.parse(backend.importSources[0].mappingJson)).toEqual({ code: 'k', label: 'l', description: 'd', parentCode: 'p' });
    const created = backend.dictionaries.find((d) => d.summary.code === 'SQL2')!;
    expect(created.summary).toMatchObject({ parentModuleId: 'app-x', moduleId: 'proc-x' });
  });

  it('keeps entered values when navigating back through every step', async () => {
    setupBackend();
    renderWizard();

    await next(); // → zakres
    await next(); // → konfiguracja
    await userEvent.type(screen.getByLabelText(/^URL/), 'https://keep');
    await next(); // → podgląd
    await next(); // → zapis
    await userEvent.type(screen.getByLabelText('Kod słownika'), 'KEEP');

    await back(); // zapis → podgląd
    expect(screen.getByRole('button', { name: 'Pobierz podgląd' })).toBeInTheDocument();
    await back(); // podgląd → konfiguracja
    expect(screen.getByLabelText(/^URL/)).toHaveValue('https://keep');
    await back(); // konfiguracja → zakres
    expect(screen.getByLabelText('Globalny')).toBeChecked();
    await back(); // zakres → źródło
    expect(screen.getByLabelText('HTTP API (JSON)')).toBeChecked();

    await next();
    await next();
    await next();
    await next();
    expect(screen.getByLabelText('Kod słownika')).toHaveValue('KEEP');
  });

  it('shows an empty-preview message and calls onCancel', async () => {
    setupBackend();
    const { onCancel } = renderWizard();

    await next();
    await next();
    await userEvent.type(screen.getByLabelText(/^URL/), 'https://empty');
    await next();
    await userEvent.click(screen.getByRole('button', { name: 'Pobierz podgląd' }));
    expect(await screen.findByText('Brak wierszy w odpowiedzi.')).toBeInTheDocument();

    await back();
    await back();
    await back();
    await userEvent.click(screen.getByRole('button', { name: 'Anuluj' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('switches DictionaryManager tabs and returns to the list when the wizard is cancelled', async () => {
    setupBackend();
    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} />);

    const tabs = await screen.findByRole('tablist', { name: 'Widoki modułu słowników' });
    await userEvent.click(within(tabs).getByRole('tab', { name: 'Import ze źródła' }));
    await screen.findByRole('heading', { name: 'Kreator importu słownika' });
    await userEvent.click(within(tabs).getByRole('tab', { name: 'Słowniki' }));
    expect(screen.queryByRole('heading', { name: 'Kreator importu słownika' })).not.toBeInTheDocument();

    await userEvent.click(within(tabs).getByRole('tab', { name: 'Import ze źródła' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Anuluj' }));
    expect(within(tabs).getByRole('tab', { name: 'Słowniki' })).toHaveAttribute('aria-selected', 'true');
  });
});
