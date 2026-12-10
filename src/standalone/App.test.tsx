import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App, SIGNIN_ATTEMPT_KEY } from './App';
import { API } from '../test/fakeBackend';
import { setupBackend } from '../test/render';

const authState: Record<string, unknown> = {};
vi.mock('react-oidc-context', () => ({ useAuth: () => authState }));

const anonymous = (signinRedirect = vi.fn().mockResolvedValue(undefined)) => {
  Object.assign(authState, { isLoading: false, isAuthenticated: false, signinRedirect });
  return signinRedirect;
};

describe('App (standalone)', () => {
  beforeEach(() => {
    for (const key of Object.keys(authState)) delete authState[key];
    sessionStorage.clear();
  });

  it('shows progress while loading and an error from the sign-in callback', () => {
    Object.assign(authState, { isLoading: true });
    const { rerender } = render(<App apiBaseUrl={API} />);
    expect(screen.getByText('Logowanie…')).toBeInTheDocument();

    Object.assign(authState, { isLoading: false, error: new Error('boom') });
    rerender(<App apiBaseUrl={API} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Nie udało się zalogować: boom');
  });

  it('redirects anonymous user to sign-in once, without a sign-in screen', async () => {
    const signinRedirect = anonymous();
    const { rerender } = render(<App apiBaseUrl={API} />);

    expect(screen.getByText('Logowanie…')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    await waitFor(() => expect(signinRedirect).toHaveBeenCalledTimes(1));
    expect(sessionStorage.getItem(SIGNIN_ATTEMPT_KEY)).toBe('1');

    rerender(<App apiBaseUrl={API} />);
    expect(signinRedirect).toHaveBeenCalledTimes(1);
  });

  it('does not redirect while sign-in is in progress or after an error', () => {
    const signinRedirect = anonymous();
    authState.activeNavigator = 'signinRedirect';
    const { unmount } = render(<App apiBaseUrl={API} />);
    expect(screen.getByText('Logowanie…')).toBeInTheDocument();
    unmount();

    delete authState.activeNavigator;
    authState.error = new Error('invalid_grant');
    render(<App apiBaseUrl={API} />);
    expect(screen.getByRole('alert')).toHaveTextContent('invalid_grant');
    expect(signinRedirect).not.toHaveBeenCalled();
  });

  it('shows error when redirect to sign-in fails', async () => {
    anonymous(vi.fn().mockRejectedValue(new Error('Serwer logowania niedostępny')));
    render(<App apiBaseUrl={API} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Nie udało się zalogować: Serwer logowania niedostępny');
    expect(sessionStorage.getItem(SIGNIN_ATTEMPT_KEY)).toBeNull();
  });

  it('does not loop when returning from sign-in without a session', () => {
    const signinRedirect = anonymous();
    sessionStorage.setItem(SIGNIN_ATTEMPT_KEY, '1');
    render(<App apiBaseUrl={API} />);
    expect(screen.getByRole('alert')).toHaveTextContent('serwer logowania nie zwrócił sesji');
    expect(signinRedirect).not.toHaveBeenCalled();
  });

  it('shows configuration error instead of redirecting', () => {
    const signinRedirect = anonymous();
    render(<App apiBaseUrl={API} authConfigured={false} />);
    expect(screen.getByRole('alert')).toHaveTextContent('VITE_OIDC_AUTHORITY');
    expect(signinRedirect).not.toHaveBeenCalled();
  });

  it('renders manager with user token', async () => {
    const backend = setupBackend();
    backend.add({ code: 'Projects' });
    sessionStorage.setItem(SIGNIN_ATTEMPT_KEY, '1');
    Object.assign(authState, { isLoading: false, isAuthenticated: true, user: { access_token: 'abc' } });
    render(<App apiBaseUrl={API} />);
    expect(await screen.findByText('Słownik Projects')).toBeInTheDocument();
    expect(backend.lastAuthHeader).toBe('Bearer abc');
    expect(sessionStorage.getItem(SIGNIN_ATTEMPT_KEY)).toBeNull();
  });
});
