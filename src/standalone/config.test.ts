import { describe, expect, it } from 'vitest';
import { appBaseUrl, readConfig } from './config';

describe('readConfig', () => {
  it('uses env values with sensible defaults', () => {
    expect(readConfig({ VITE_API_BASE_URL: 'https://x', VITE_OIDC_AUTHORITY: 'https://idp' })).toMatchObject({
      apiBaseUrl: 'https://x',
      authority: 'https://idp',
      clientId: 'dictionaries-ui',
    });
    expect(readConfig({}).apiBaseUrl).toBe('https://localhost:7180');
    expect(readConfig().scope).toBe('openid profile');
    expect(readConfig({}).clientId).toBe('dictionaries-ui');
  });
});

describe('appBaseUrl', () => {
  it('keeps the sub-path and drops query and hash (relative base from the build)', () => {
    expect(appBaseUrl('https://serwer/dev/aplikacja/?code=abc&state=xyz#frag', './')).toBe('https://serwer/dev/aplikacja/');
    expect(appBaseUrl('https://serwer/dev/aplikacja/index.html', './')).toBe('https://serwer/dev/aplikacja/');
  });

  it('works at the root and with an absolute base', () => {
    expect(appBaseUrl('http://localhost:5173/?code=1', './')).toBe('http://localhost:5173/');
    expect(appBaseUrl('https://serwer/inna/strona', '/prod/slowniki/')).toBe('https://serwer/prod/slowniki/');
  });

  it('defaults to the current page and the Vite base', () => {
    const expected = new URL(import.meta.env.BASE_URL, window.location.href);
    expected.search = '';
    expected.hash = '';
    expect(appBaseUrl()).toBe(expected.href);
  });
});
