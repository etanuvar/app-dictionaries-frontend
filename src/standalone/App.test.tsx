import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { API } from '../test/fakeBackend';
import { setupBackend } from '../test/render';

const authState: Record<string, unknown> = {};
vi.mock('react-oidc-context', () => ({ useAuth: () => authState }));

describe('App (standalone)', () => {
  beforeEach(() => {
    for (const key of Object.keys(authState)) delete authState[key];
  });

  it('shows loading and errors', () => {
    Object.assign(authState, { isLoading: true });
    const { rerender } = render(<App apiBaseUrl={API} />);
    expect(screen.getByText('Logowanie…')).toBeInTheDocument();

    Object.assign(authState, { isLoading: false, error: new Error('boom') });
    rerender(<App apiBaseUrl={API} />);
    expect(screen.getByRole('alert')).toHaveTextContent('boom');
  });

  it('asks anonymous user to sign in', async () => {
    const signinRedirect = vi.fn().mockResolvedValue(undefined);
    Object.assign(authState, { isLoading: false, isAuthenticated: false, signinRedirect });
    render(<App apiBaseUrl={API} />);
    await userEvent.click(screen.getByRole('button', { name: 'Zaloguj się' }));
    expect(signinRedirect).toHaveBeenCalled();
  });

  it('renders manager with user token', async () => {
    const backend = setupBackend();
    backend.add({ code: 'Projects' });
    Object.assign(authState, { isLoading: false, isAuthenticated: true, user: { access_token: 'abc' } });
    render(<App apiBaseUrl={API} />);
    expect(await screen.findByText('Słownik Projects')).toBeInTheDocument();
    expect(backend.lastAuthHeader).toBe('Bearer abc');
  });
});
