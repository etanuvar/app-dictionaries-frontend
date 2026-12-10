import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { ApiProvider } from '../api/ApiContext';
import { FakeBackend, API } from './fakeBackend';
import { server } from './server';

export function setupBackend(): FakeBackend {
  const backend = new FakeBackend();
  server.use(backend.handler);
  return backend;
}

export const getToken = async () => 'test-token';

export function renderWithApi(ui: ReactElement) {
  return render(
    <ApiProvider apiBaseUrl={API} getAccessToken={getToken}>
      {ui}
    </ApiProvider>,
  );
}
