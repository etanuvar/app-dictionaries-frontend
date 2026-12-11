/**
 * Konfiguracja trybu samodzielnego – tylko trzy wartości:
 * adres API, adres serwera OpenID Connect i clientId aplikacji UI.
 */
export interface AppConfig {
  apiBaseUrl: string;
  authority: string;
  clientId: string;
  scope: string;
}

export const DEFAULT_SCOPE = 'openid profile';

export function readConfig(env: Record<string, string | undefined> = import.meta.env): AppConfig {
  return {
    apiBaseUrl: env.VITE_API_BASE_URL ?? 'https://localhost:7180',
    authority: env.VITE_OIDC_AUTHORITY ?? '',
    clientId: env.VITE_OIDC_CLIENT_ID ?? 'dictionaries-ui',
    scope: DEFAULT_SCOPE,
  };
}

/**
 * Adres aplikacji z podkatalogiem, bez query i hash – adres powrotu z serwera logowania.
 * `base` to katalog bazowy Vite (`import.meta.env.BASE_URL`, w buildzie `./`) rozwijany względem bieżącej strony,
 * np. https://serwer/dev/aplikacja/?code=… → https://serwer/dev/aplikacja/.
 */
export function appBaseUrl(location: string = window.location.href, base: string = import.meta.env.BASE_URL): string {
  const url = new URL(base, location);
  url.search = '';
  url.hash = '';
  return url.href;
}
