import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DictionaryManager } from '../../components/DictionaryManager';
import { ImportWizard } from '../../components/ImportWizard';
import { ApiProvider } from '../../api/ApiContext';
import { API } from '../fakeBackend';
import { getToken, setupBackend } from '../render';

describe('ImportWizard (integration)', () => {
  it('walks through a full HTTP import configuration', async () => {
    const backend = setupBackend();
    backend.importModules = [
      { id: 'app-1', name: 'CRM', subModules: [{ id: 'proc-1', name: 'Leady' }] },
    ];
    backend.importPreview = {
      rowCount: 1,
      error: null,
      rows: [{ code: 'A', label: 'Alpha', description: null, sortOrder: 0, isActive: true, parentCode: null, attributesJson: null }],
    };

    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} />);

    await userEvent.click(await screen.findByRole('tab', { name: 'Import ze źródła' }));
    await screen.findByRole('heading', { name: 'Kreator importu słownika' });

    // Krok 1: HTTP domyślnie zaznaczony
    await userEvent.click(screen.getByRole('button', { name: 'Dalej' }));

    // Krok 2: aplikacja z listy
    await userEvent.click(screen.getByLabelText('Aplikacja'));
    const appSelect = await screen.findByRole('combobox', { name: /Aplikacja/i });
    await userEvent.selectOptions(appSelect, 'app-1');
    await userEvent.click(screen.getByRole('button', { name: 'Dalej' }));

    // Krok 3: konfiguracja HTTP
    await userEvent.type(screen.getByLabelText(/URL/i), 'https://ext/api');
    await userEvent.click(screen.getByRole('button', { name: 'Dalej' }));

    // Krok 4: podgląd
    await userEvent.click(screen.getByRole('button', { name: 'Pobierz podgląd' }));
    await screen.findByRole('table', { name: 'Podgląd importu' });
    expect(screen.getByRole('cell', { name: 'Alpha' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dalej' }));

    // Krok 5: zapis
    await userEvent.type(screen.getByLabelText('Kod słownika'), 'LEADS');
    await userEvent.type(screen.getByLabelText('Nazwa'), 'Lista leadów');
    await userEvent.click(screen.getByRole('button', { name: 'Zapisz konfigurację' }));

    await waitFor(() => expect(backend.importSources).toHaveLength(1));
    expect(backend.importSources[0]).toMatchObject({
      providerType: 'http-json',
      cronExpression: '0 * * * *',
      isEnabled: false,
    });
    const created = backend.dictionaries.find((d) => d.summary.code === 'LEADS')!;
    expect(created.summary.parentModuleId).toBe('app-1');
  });

  it('shows preview error without crashing', async () => {
    const backend = setupBackend();
    backend.importPreview = { rows: [], rowCount: 0, error: 'Nie działa HTTP' };
    render(
      <ApiProvider apiBaseUrl={API} getAccessToken={getToken}>
        <ImportWizard onConfigured={() => {}} onCancel={() => {}} />
      </ApiProvider>,
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Dalej' }));
    await userEvent.click(screen.getByRole('button', { name: 'Dalej' })); // scope -> config
    await userEvent.type(screen.getByLabelText(/URL/i), 'https://broken');
    await userEvent.click(screen.getByRole('button', { name: 'Dalej' }));
    await userEvent.click(screen.getByRole('button', { name: 'Pobierz podgląd' }));

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Nie działa HTTP')).toBeInTheDocument();
  });

  it('allows SQL provider with free-text GUID when module list is empty', async () => {
    const backend = setupBackend();
    render(
      <ApiProvider apiBaseUrl={API} getAccessToken={getToken}>
        <ImportWizard onConfigured={() => {}} onCancel={() => {}} />
      </ApiProvider>,
    );

    await userEvent.click(screen.getByLabelText('MS SQL (baza danych)'));
    await userEvent.click(screen.getByRole('button', { name: 'Dalej' }));
    await userEvent.click(screen.getByLabelText('Aplikacja'));
    const guidInput = await screen.findByLabelText('Identyfikator aplikacji (GUID)');
    await userEvent.type(guidInput, 'app-x');
    await userEvent.click(screen.getByRole('button', { name: 'Dalej' }));
    await userEvent.type(screen.getByLabelText('Connection string'), 'Server=.;Database=D');
    await userEvent.click(screen.getByRole('button', { name: 'Dalej' }));
    await userEvent.click(screen.getByRole('button', { name: 'Dalej' })); // skip preview
    await userEvent.type(screen.getByLabelText('Kod słownika'), 'SQL1');
    await userEvent.type(screen.getByLabelText('Nazwa'), 'SQL słownik');
    await userEvent.click(screen.getByLabelText('Włącz synchronizację od razu (można włączyć później)'));
    await userEvent.click(screen.getByRole('button', { name: 'Zapisz konfigurację' }));

    await waitFor(() => expect(backend.importSources).toHaveLength(1));
    expect(backend.importSources[0].providerType).toBe('sql-server');
    expect(backend.importSources[0].isEnabled).toBe(true);
  });
});
