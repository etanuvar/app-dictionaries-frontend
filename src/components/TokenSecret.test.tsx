import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TokenSecret } from './TokenSecret';

describe('TokenSecret', () => {
  it('selects the whole token value on focus', () => {
    render(
      <TokenSecret
        token={{ id: 't1', parentModuleId: 'app-1', name: 'Aplikacja app-1', prefix: 'pre', plainTextToken: 'pre.secret-value' }}
        onDismiss={vi.fn()}
      />,
    );
    const input = screen.getByLabelText('Wartość tokenu') as HTMLInputElement;
    fireEvent.focus(input);
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe('pre.secret-value'.length);
  });
});
