import { describe, expect, it } from 'vitest';
import { themeToStyle } from './theme';

describe('themeToStyle', () => {
  it('maps overrides to prefixed CSS variables and skips empty values', () => {
    expect(themeToStyle({ 'color-primary': '#123456', 'radius-md': '' })).toEqual({ '--dict-color-primary': '#123456' });
    expect(themeToStyle()).toEqual({});
  });
});
