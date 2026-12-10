import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDictionaryApi } from './ApiContext';

function Consumer() {
  useDictionaryApi();
  return null;
}

describe('useDictionaryApi', () => {
  it('throws outside provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Consumer />)).toThrow(/ApiProvider/);
    spy.mockRestore();
  });
});
