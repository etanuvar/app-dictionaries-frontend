import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ThemeRoot } from './ThemeRoot';

describe('ThemeRoot', () => {
  it('scopes theme overrides as CSS variables', () => {
    render(<ThemeRoot theme={{ 'color-primary': 'rgb(1, 2, 3)' }}><span>treść</span></ThemeRoot>);
    const root = screen.getByTestId('dict-root');
    expect(root).toHaveClass('dict-root');
    expect(root.style.getPropertyValue('--dict-color-primary')).toBe('rgb(1, 2, 3)');
  });
});
