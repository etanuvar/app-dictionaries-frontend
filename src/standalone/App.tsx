import { useCallback } from 'react';
import { useAuth } from 'react-oidc-context';
import { DictionaryManager } from '../components/DictionaryManager';
import { ThemeRoot } from '../components/ThemeRoot';

/** Tryb samodzielny: logowanie OIDC (Authorization Code + PKCE) i pełny manager słowników. */
export function App({ apiBaseUrl }: { apiBaseUrl: string }) {
  const auth = useAuth();
  const getAccessToken = useCallback(async () => auth.user?.access_token, [auth.user]);

  if (auth.isLoading) {
    return <ThemeRoot><p className="dict-muted" style={{ padding: 16 }}>Logowanie…</p></ThemeRoot>;
  }

  if (auth.error) {
    return <ThemeRoot><div className="dict-alert dict-alert--error" role="alert">Błąd logowania: {auth.error.message}</div></ThemeRoot>;
  }

  if (!auth.isAuthenticated) {
    return (
      <ThemeRoot>
        <div className="dict-card" style={{ margin: 32, maxWidth: 420 }}>
          <h2>Słowniki</h2>
          <p>Zaloguj się, aby zarządzać słownikami.</p>
          <button className="dict-btn dict-btn--primary" type="button" onClick={() => void auth.signinRedirect()}>
            Zaloguj się
          </button>
        </div>
      </ThemeRoot>
    );
  }

  return <DictionaryManager apiBaseUrl={apiBaseUrl} getAccessToken={getAccessToken} />;
}
