import { useState, type FormEvent } from 'react';
import type { DictionaryEntry, EntryInput } from '../api/types';

export interface EntryFormProps {
  entry?: DictionaryEntry | null;
  onSubmit: (input: EntryInput) => Promise<void>;
  onCancel?: () => void;
}

export function EntryForm({ entry, onSubmit, onCancel }: EntryFormProps) {
  const [code, setCode] = useState(entry?.code ?? '');
  const [label, setLabel] = useState(entry?.label ?? '');
  const [sortOrder, setSortOrder] = useState(entry?.sortOrder ?? 0);
  const [isActive, setIsActive] = useState(entry?.isActive ?? true);

  async function submit(e: FormEvent) {
    e.preventDefault();
    await onSubmit({ entryKey: entry?.entryKey ?? null, code: code.trim(), label: label.trim(), sortOrder, isActive, description: entry?.description ?? null });
    if (!entry) {
      setCode('');
      setLabel('');
      setSortOrder(0);
      setIsActive(true);
    }
  }

  return (
    <form className="dict-form" onSubmit={submit} aria-label={entry ? 'Edycja wpisu' : 'Nowy wpis'}>
      <label className="dict-field">
        Kod wpisu
        <input className="dict-input" value={code} onChange={(e) => setCode(e.target.value)} required />
      </label>
      <label className="dict-field">
        Etykieta
        <input className="dict-input" value={label} onChange={(e) => setLabel(e.target.value)} required />
      </label>
      <label className="dict-field">
        Kolejność
        <input className="dict-input" type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} />
      </label>
      <label className="dict-field">
        <span>
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} /> Aktywny
        </span>
      </label>
      <div className="dict-toolbar">
        <button className="dict-btn dict-btn--primary" type="submit" disabled={!code.trim() || !label.trim()}>
          {entry ? 'Zapisz wpis' : 'Dodaj wpis'}
        </button>
        {onCancel && (
          <button className="dict-btn" type="button" onClick={onCancel}>
            Anuluj
          </button>
        )}
      </div>
    </form>
  );
}
