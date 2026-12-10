import { useState, type FormEvent } from 'react';
import { useDictionaryApi } from '../api/ApiContext';
import type { CreatedApiToken } from '../api/types';
import { TokenSecret } from './TokenSecret';
import { errorMessage } from './useAsync';

export interface CreateDictionaryFormProps {
  parentModuleId?: string;
  moduleId?: string;
  onCreated: (id: string) => void;
}

export function CreateDictionaryForm({ parentModuleId, moduleId, onCreated }: CreateDictionaryFormProps) {
  const api = useDictionaryApi();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [token, setToken] = useState<CreatedApiToken | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setToken(null);
    try {
      const result = await api.create({ code: code.trim(), name: name.trim(), parentModuleId, moduleId });
      setCode('');
      setName('');
      setToken(result.generatedApiToken);
      onCreated(result.id);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="dict-card" onSubmit={submit} aria-label="Nowy słownik">
      <h2>Nowy słownik</h2>
      {error && <div className="dict-alert dict-alert--error" role="alert">{error}</div>}
      {token && <TokenSecret token={token} onDismiss={() => setToken(null)} />}
      <div className="dict-form">
        <label className="dict-field">
          Kod
          <input className="dict-input" value={code} onChange={(e) => setCode(e.target.value)} required />
        </label>
        <label className="dict-field">
          Nazwa
          <input className="dict-input" value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <button className="dict-btn dict-btn--primary" type="submit" disabled={busy || !code.trim() || !name.trim()}>
          Utwórz
        </button>
      </div>
    </form>
  );
}
