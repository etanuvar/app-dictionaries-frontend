import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EntryForm } from './EntryForm';

describe('EntryForm', () => {
  it('submits a new entry and resets fields', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<EntryForm onSubmit={onSubmit} />);

    const add = screen.getByRole('button', { name: 'Dodaj wpis' });
    expect(add).toBeDisabled();

    await userEvent.type(screen.getByLabelText('Kod wpisu'), ' A1 ');
    await userEvent.type(screen.getByLabelText('Etykieta'), 'Pierwszy');
    await userEvent.clear(screen.getByLabelText('Kolejność'));
    await userEvent.type(screen.getByLabelText('Kolejność'), '5');
    await userEvent.click(screen.getByLabelText('Aktywny'));
    await userEvent.click(add);

    expect(onSubmit).toHaveBeenCalledWith({ entryKey: null, code: 'A1', label: 'Pierwszy', sortOrder: 5, isActive: false, description: null });
    expect(screen.getByLabelText('Kod wpisu')).toHaveValue('');
  });

  it('edits existing entry and supports cancel', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onCancel = vi.fn();
    const entry = { entryKey: 'k1', code: 'B', label: 'Beta', description: 'opis', sortOrder: 2, isActive: true, parentEntryKey: null };
    render(<EntryForm entry={entry} onSubmit={onSubmit} onCancel={onCancel} />);

    await userEvent.click(screen.getByRole('button', { name: 'Zapisz wpis' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ entryKey: 'k1', code: 'B', description: 'opis' }));
    expect(screen.getByLabelText('Kod wpisu')).toHaveValue('B');

    await userEvent.click(screen.getByRole('button', { name: 'Anuluj' }));
    expect(onCancel).toHaveBeenCalled();
  });
});
