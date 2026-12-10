import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from 'react-oidc-context';
import { DictionaryManager } from '../components/DictionaryManager';
import { ThemeRoot } from '../components/ThemeRoot';
import { errorMessage } from '../components/useAsync';

/** Znacznik w sessionStorage: przekierowanie do logowania już było – kolejny brak sesji to błąd, nie pętla. */
export const SIGNIN_ATTEMPT_KEY = 'dictionaries-ui:signin-attempt';

export interface AppProps {
  apiBaseUrl: string;
  /** Czy podano adres serwera logowania i clientId (VITE_OIDC_AUTHORITY, VITE_OIDC_CLIENT_ID). */
  authConfigured?: boolean;
}

/**
 * Tryb samodzielny: logowanie OIDC (Authorization Code + PKCE) i pełny manager słowników.
 * Bez ekranu logowania – niezalogowany użytkownik jest od razu przekierowywany do serwera logowania.
 * Gdy się nie da (brak konfiguracji, serwer niedostępny, powrót bez sesji), widzi tylko komunikat błędu.
 */
export function App({ apiBaseUrl, authConfigured = true }: AppProps) {
  const auth = useAuth();
  const getAccessToken = useCallback(async () => auth.user?.access_token, [auth.user]);
  const [redirectError, setRedirectError] = useState<string | null>(null);
  const redirectStarted = useRef(false);

  const mustSignIn = authConfigured && !auth.isLoading && !auth.error && !auth.isAuthenticated && !auth.activeNavigator;

  useEffect(() => {
    if (auth.isAuthenticated) {
      sessionStorage.removeItem(SIGNIN_ATTEMPT_KEY);
    }
  }, [auth.isAuthenticated]);

  useEffect(() => {
    if (!mustSignIn || redirectStarted.current) {
      return;
    }

    redirectStarted.current = true;
    if (sessionStorage.getItem(SIGNIN_ATTEMPT_KEY)) {
      // Wróciliśmy od serwera logowania bez sesji – nie przekierowujemy ponownie (ochrona przed pętlą).
      sessionStorage.removeItem(SIGNIN_ATTEMPT_KEY);
      setRedirectError('serwer logowania nie zwrócił sesji. Odśwież stronę, aby spróbować ponownie.');
      return;
    }

    sessionStorage.setItem(SIGNIN_ATTEMPT_KEY, '1');
    auth.signinRedirect().catch((e: unknown) => {
      sessionStorage.removeItem(SIGNIN_ATTEMPT_KEY);
      setRedirectError(errorMessage(e));
    });
  }, [mustSignIn, auth]);

  const error = !authConfigured
    ? 'brak konfiguracji serwera logowania (VITE_OIDC_AUTHORITY, VITE_OIDC_CLIENT_ID).'
    : auth.error?.message ?? redirectError;
  if (error) {
    return <ThemeRoot><div className="dict-alert dict-alert--error" role="alert">Nie udało się zalogować: {error}</div></ThemeRoot>;
  }

  if (!auth.isAuthenticated) {
    return <ThemeRoot><p className="dict-muted" style={{ padding: 16 }}>Logowanie…</p></ThemeRoot>;
  }

  return <DictionaryManager apiBaseUrl={apiBaseUrl} getAccessToken={getAccessToken} />;
}
