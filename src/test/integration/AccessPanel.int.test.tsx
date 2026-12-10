import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DictionaryManager } from '../../components/DictionaryManager';
import { API } from '../fakeBackend';
import { getToken, setupBackend } from '../render';

const GROUP = '3f2504e0-4f89-11d3-9a0c-0305e82c3301';

async function openAccess(code: string) {
  await userEvent.click(await screen.findByText(`Słownik ${code}`));
  return screen.findByRole('region', { name: 'Dostęp' });
}

describe('AccessPanel (integration)', () => {
  it('shows owner and manages user/group permissions', async () => {
    const backend = setupBackend();
    const d = backend.add({ code: 'Projects' }, { published: ['P1'], permissions: [{ principalType: 'USER', principalId: 'bob', rights: ['READ_DRAFT'] }] });
    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} />);
    const panel = await openAccess('Projects');

    expect(within(panel).getByText('alice')).toBeInTheDocument();
    expect(within(panel).getByText('to Ty')).toBeInTheDocument();
    expect(within(panel).getByRole('cell', { name: 'Podgląd draftu' })).toBeInTheDocument();

    const form = within(panel).getByRole('form', { name: 'Nadaj uprawnienia' });
    await userEvent.selectOptions(within(form).getByLabelText('Typ'), 'GROUP');
    await userEvent.type(within(form).getByLabelText('Identyfikator'), GROUP);
    await userEvent.click(within(form).getByLabelText('Publikacja'));
    await userEvent.click(within(form).getByLabelText('Podgląd draftu'));
    await userEvent.click(within(form).getByRole('button', { name: 'Nadaj' }));

    expect(await within(panel).findByText('Zapisano uprawnienia.')).toBeInTheDocument();
    expect(d.permissions).toContainEqual({ principalType: 'GROUP', principalId: GROUP, rights: ['PUBLISH'] });
    expect(await within(panel).findByRole('cell', { name: 'Grupa' })).toBeInTheDocument();

    await userEvent.click(within(panel).getByRole('button', { name: 'Odbierz bob' }));
    expect(await within(panel).findByText('Odebrano uprawnienia.')).toBeInTheDocument();
    expect(d.permissions.map((p) => p.principalId)).toEqual([GROUP]);
  });

  it('configures what an application token may do and regenerates it', async () => {
    const backend = setupBackend();
    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} parentModuleId="app-1" />);
    await screen.findByText('Brak słowników.');
    await userEvent.type(screen.getByLabelText('Kod'), 'Zadania');
    await userEvent.type(screen.getByLabelText('Nazwa'), 'Zadania');
    await userEvent.click(screen.getByRole('button', { name: 'Utwórz' }));

    const panel = await screen.findByRole('region', { name: 'Dostęp' });
    expect(await within(panel).findByRole('cell', { name: 'Odczyt opublikowanej' })).toBeInTheDocument();

    const form = within(panel).getByRole('form', { name: 'Dostęp tokenu' });
    expect(within(form).getByLabelText('ParentModuleId aplikacji')).toHaveValue('app-1');
    await userEvent.click(within(form).getByLabelText('Odczyt draftu'));
    await userEvent.click(within(form).getByRole('button', { name: 'Zapisz dostęp' }));
    expect(await within(panel).findByText('Zapisano dostęp tokenu.')).toBeInTheDocument();
    expect(backend.dictionaries[0].tokenGrants[0].rights).toEqual(['READ_PUBLISHED', 'READ_DRAFT']);

    // Aplikacja bez tokenu – błąd z serwera.
    const module = within(form).getByLabelText('ParentModuleId aplikacji');
    await userEvent.clear(module);
    await userEvent.type(module, 'app-unknown');
    await userEvent.click(within(form).getByRole('button', { name: 'Zapisz dostęp' }));
    expect(await within(panel).findByText('Aplikacja nie ma jeszcze tokenu API.')).toBeInTheDocument();

    await userEvent.click(within(panel).getByRole('button', { name: 'Nowy token app-1' }));
    const secret = await within(panel).findByRole('status', { name: 'Nowy token API' });
    expect((within(secret).getByLabelText('Wartość tokenu') as HTMLInputElement).value).toMatch(/^pretok-1\./);
    await userEvent.click(within(secret).getByRole('button', { name: 'Kopiuj' }));
    await userEvent.click(within(secret).getByRole('button', { name: 'Zamknij' }));

    await userEvent.click(within(panel).getByRole('button', { name: 'Odbierz dostęp app-1' }));
    expect(await within(panel).findByText('Brak tokenów z dostępem.')).toBeInTheDocument();
  });

  it('owner transfers ownership and loses management rights', async () => {
    const backend = setupBackend();
    const d = backend.add({ code: 'Owned' }, { published: ['A'] });
    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} />);
    const panel = await openAccess('Owned');

    await userEvent.type(within(panel).getByLabelText('Nowy właściciel (UserId)'), 'carol');
    await userEvent.click(within(panel).getByRole('button', { name: 'Przekaż własność' }));

    expect(d.summary.ownerUserId).toBe('carol');
    expect(await screen.findByRole('heading', { name: 'Słownik Owned' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Dostęp' })).not.toBeInTheDocument());
  });

  it('shows read-only access info for users who only manage tokens', async () => {
    const backend = setupBackend();
    backend.add(
      { code: 'Tokens' },
      {
        owner: 'bob',
        rights: ['MANAGE_API_TOKENS'],
        tokenGrants: [{ apiTokenId: 't1', parentModuleId: 'app-9', tokenName: 'X', prefix: 'abc', isActive: false, rights: ['READ_VERSIONS'] }],
      },
    );
    render(<DictionaryManager apiBaseUrl={API} getAccessToken={getToken} />);
    const panel = await openAccess('Tokens');

    expect(within(panel).getByText('bob')).toBeInTheDocument();
    expect(within(panel).queryByText('to Ty')).not.toBeInTheDocument();
    expect(within(panel).queryByRole('form', { name: 'Przekaż własność' })).not.toBeInTheDocument();
    expect(within(panel).queryByRole('form', { name: 'Nadaj uprawnienia' })).not.toBeInTheDocument();
    expect(within(panel).getByText('Tylko właściciel.')).toBeInTheDocument();
    expect(within(panel).getByText('unieważniony')).toBeInTheDocument();
    expect(within(panel).getByRole('cell', { name: 'Odczyt archiwalnych' })).toBeInTheDocument();
  });
});
