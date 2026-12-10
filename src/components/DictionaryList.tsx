import { useState } from 'react';
import { useDictionaryApi } from '../api/ApiContext';
import type { DictionarySummary } from '../api/types';
import { useAsync } from './useAsync';

export interface DictionaryListProps {
  parentModuleId?: string;
  moduleId?: string;
  selectedId?: string | null;
  onSelect?: (dictionary: DictionarySummary) => void;
  refreshKey?: number;
}

const scopeLabel: Record<DictionarySummary['scopeKind'], string> = {
  GLOBAL: 'Globalny',
  APPLICATION: 'Aplikacji',
  PROCESS: 'Procesu',
};

export function DictionaryList({ parentModuleId, moduleId, selectedId, onSelect, refreshKey = 0 }: DictionaryListProps) {
  const api = useDictionaryApi();
  const [search, setSearch] = useState('');
  const { data, error, loading } = useAsync(
    () => api.list({ search, parentModuleId, moduleId }),
    [api, search, parentModuleId, moduleId, refreshKey],
  );

  return (
    <section className="dict-card" aria-label="Lista słowników">
      <h2>Słowniki</h2>
      <div className="dict-toolbar">
        <input
          className="dict-input"
          type="search"
          placeholder="Szukaj po kodzie lub nazwie"
          aria-label="Szukaj słownika"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {error && <div className="dict-alert dict-alert--error" role="alert">{error}</div>}
      {loading && !data && <p className="dict-muted">Ładowanie…</p>}
      {data && data.length === 0 && <p className="dict-muted">Brak słowników.</p>}
      <ul className="dict-list">
        {data?.map((d) => (
          <li key={d.id}>
            <button type="button" aria-current={d.id === selectedId} onClick={() => onSelect?.(d)}>
              <span>
                <strong>{d.name}</strong>
                <br />
                <span className="dict-muted">{d.code} · {scopeLabel[d.scopeKind]}</span>
              </span>
              <span>
                {d.publishedVersion ? <span className="dict-badge">v{d.publishedVersion}</span> : <span className="dict-badge dict-badge--muted">nieopublikowany</span>}{' '}
                {d.hasDraft && <span className="dict-badge dict-badge--draft">draft</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
