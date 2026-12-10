import { describe, expect, it } from 'vitest';
import { readConfig } from './config';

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
