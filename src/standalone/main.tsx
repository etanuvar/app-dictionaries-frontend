import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from 'react-oidc-context';
import { WebStorageStateStore } from 'oidc-client-ts';
import { App } from './App';
import { appBaseUrl, readConfig } from './config';

const config = readConfig();
// Adres z podkatalogiem (np. https://serwer/dev/aplikacja/) – musi być dozwolonym adresem powrotu w serwerze logowania.
const appUrl = appBaseUrl();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider
      authority={config.authority}
      client_id={config.clientId}
      redirect_uri={appUrl}
      post_logout_redirect_uri={appUrl}
      scope={config.scope}
      userStore={new WebStorageStateStore({ store: window.sessionStorage })}
      onSigninCallback={() => window.history.replaceState({}, document.title, window.location.pathname)}
      automaticSilentRenew
    >
      <App apiBaseUrl={config.apiBaseUrl} authConfigured={Boolean(config.authority && config.clientId)} />
    </AuthProvider>
  </StrictMode>,
);
