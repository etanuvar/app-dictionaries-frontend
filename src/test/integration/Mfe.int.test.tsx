import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import DictionaryListMfe from '../../mfe/DictionaryListMfe';
import DictionaryManagerMfe from '../../mfe/DictionaryManagerMfe';
import { DictionaryEditor } from '../../components/DictionaryEditor';
import { HistoryPanel } from '../../components/HistoryPanel';
import { API } from '../fakeBackend';
import { getToken, renderWithApi, setupBackend } from '../render';

describe('Exposed MFE modules', () => {
  it('DictionaryList module renders inside host and reports selection', async () => {
    const backend = setupBackend();
    backend.add({ code: 'Countries', parentModuleId: 'app-9', scopeKind: 'APPLICATION' });
    backend.add({ code: 'Other', parentModuleId: 'app-1', scopeKind: 'APPLICATION' });
    const onSelect = vi.fn();

    render(<DictionaryListMfe apiBaseUrl={API} getAccessToken={getToken} parentModuleId="app-9" onSelect={onSelect} theme={{ 'color-primary': '#000' }} />);
    await userEvent.click(await screen.findByText('Słownik Countries'));

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ code: 'Countries' }));
    expect(screen.queryByText('Słownik Other')).not.toBeInTheDocument();
    expect(screen.getByText(/Aplikacji/)).toBeInTheDocument();
  });

  it('DictionaryManager module is the default export', () => {
    expect(DictionaryManagerMfe).toBeTypeOf('function');
  });
});

describe('Editor edge cases', () => {
  it('shows not found and history fallbacks', async () => {
    const backend = setupBackend();
    const d = backend.add({ code: 'H' }, { published: ['A'] });
    d.history.push({ id: 9, eventType: 'CustomEvent', dictionaryVersion: null, occurredAt: '2026-12-10T12:00:00Z', userId: 'svc', userName: null });

    renderWithApi(<DictionaryEditor dictionaryId="missing" />);
    expect(await screen.findByText('Słownik nie istnieje.')).toBeInTheDocument();

    renderWithApi(<HistoryPanel dictionaryId={d.summary.id} />);
    expect(await screen.findByText('CustomEvent')).toBeInTheDocument();
    expect(screen.getByText(/svc/)).toBeInTheDocument();
  });

  it('shows empty history and history errors', async () => {
    const backend = setupBackend();
    const d = backend.add({ code: 'E' });
    d.history = [];
    renderWithApi(<HistoryPanel dictionaryId={d.summary.id} />);
    expect(await screen.findByText('Brak zdarzeń do wyświetlenia.')).toBeInTheDocument();

    backend.failNext = { code: 'x', message: 'Historia niedostępna' };
    renderWithApi(<HistoryPanel dictionaryId={d.summary.id} refreshKey={1} />);
    expect(await screen.findByText('Historia niedostępna')).toBeInTheDocument();
  });
});
