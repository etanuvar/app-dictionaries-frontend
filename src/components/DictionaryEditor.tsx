import { useState } from 'react';
import { useDictionaryApi } from '../api/ApiContext';
import { hasRight } from '../api/dictionaryApi';
import type { DictionaryEntry, EntryInput, VersionBump } from '../api/types';
import { AccessPanel } from './AccessPanel';
import { EntryForm } from './EntryForm';
import { HistoryPanel } from './HistoryPanel';
import { errorMessage, useAsync } from './useAsync';

export interface DictionaryEditorProps {
  dictionaryId: string;
  readOnly?: boolean;
  onChanged?: () => void;
}

const bumpOptions: { value: VersionBump | ''; label: string }[] = [
  { value: '', label: 'Automatycznie' },
  { value: 'PATCH', label: 'PATCH' },
  { value: 'MINOR', label: 'MINOR' },
  { value: 'MAJOR', label: 'MAJOR' },
];

export function DictionaryEditor({ dictionaryId, readOnly = false, onChanged }: DictionaryEditorProps) {
  const api = useDictionaryApi();
  const { data, error, loading, reload } = useAsync(() => api.details(dictionaryId), [api, dictionaryId]);
  const [editing, setEditing] = useState<DictionaryEntry | null>(null);
  const [bump, setBump] = useState<VersionBump | ''>('');
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [historyKey, setHistoryKey] = useState(0);

  async function run(action: () => Promise<unknown>, success?: string) {
    setMessage(null);
    try {
      await action();
      if (success) {
        setMessage({ kind: 'success', text: success });
      }
      reload();
      setHistoryKey((k) => k + 1);
      onChanged?.();
    } catch (e) {
      setMessage({ kind: 'error', text: errorMessage(e) });
    }
  }

  if (loading && !data) {
    return <p className="dict-muted">Ładowanie słownika…</p>;
  }

  if (error || !data) {
    return <div className="dict-alert dict-alert--error" role="alert">{error ?? 'Słownik nie istnieje.'}</div>;
  }

  const imported = data.summary.sourceType === 'IMPORTED';
  const canEdit = !readOnly && !imported && !data.summary.isArchived && hasRight(data.myRights, 'EDIT_ENTRIES');
  const canPublish = !readOnly && hasRight(data.myRights, 'PUBLISH');
  const version = data.draft ?? data.published;
  const entries = [...(version?.entries ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code));

  const save = (input: EntryInput) =>
    run(async () => {
      await api.upsertEntry(dictionaryId, input);
      setEditing(null);
    });

  return (
    <div>
      <section className="dict-card" aria-label="Szczegóły słownika">
        <h2>{data.summary.name}</h2>
        <p className="dict-muted">
          {data.summary.code} · opublikowana: {data.summary.publishedVersion ? `v${data.summary.publishedVersion}` : 'brak'}
          {data.draft && <> · <span className="dict-badge dict-badge--draft">draft</span></>}
          {imported && <> · <span className="dict-badge dict-badge--muted">importowany</span></>}
        </p>

        {message && (
          <div className={`dict-alert dict-alert--${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>
            {message.text}
          </div>
        )}

        {data.draft && canPublish && (
          <div className="dict-toolbar" aria-label="Publikacja">
            <span className="dict-muted">Wymagane podbicie: {data.requiredBump ?? '–'}</span>
            <select className="dict-input" aria-label="Poziom wersji" value={bump} onChange={(e) => setBump(e.target.value as VersionBump | '')}>
              {bumpOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <button
              className="dict-btn dict-btn--primary"
              type="button"
              onClick={() => run(async () => {
                const v = await api.publish(dictionaryId, bump || null, null);
                setMessage({ kind: 'success', text: `Opublikowano wersję ${v}.` });
              })}
            >
              Publikuj
            </button>
            {data.published && (
              <button className="dict-btn dict-btn--danger" type="button" onClick={() => run(() => api.discardDraft(dictionaryId), 'Odrzucono wersję roboczą.')}>
                Odrzuć draft
              </button>
            )}
          </div>
        )}

        <table className="dict-table">
          <thead>
            <tr>
              <th>Kod</th>
              <th>Etykieta</th>
              <th>Kolejność</th>
              <th>Status</th>
              {canEdit && <th aria-label="Akcje" />}
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.entryKey}>
                <td>{e.code}</td>
                <td>{e.label}</td>
                <td>{e.sortOrder}</td>
                <td>{e.isActive ? 'aktywny' : 'nieaktywny'}</td>
                {canEdit && (
                  <td>
                    <button className="dict-btn" type="button" onClick={() => setEditing(e)} aria-label={`Edytuj ${e.code}`}>
                      Edytuj
                    </button>{' '}
                    <button
                      className="dict-btn dict-btn--danger"
                      type="button"
                      aria-label={`Usuń ${e.code}`}
                      onClick={() => run(() => api.removeEntry(dictionaryId, e.entryKey))}
                    >
                      Usuń
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td colSpan={canEdit ? 5 : 4} className="dict-muted">Brak wpisów.</td>
              </tr>
            )}
          </tbody>
        </table>

        {canEdit && (
          <div style={{ marginTop: 'var(--dict-space-4)' }}>
            <EntryForm key={editing?.entryKey ?? 'new'} entry={editing} onSubmit={save} onCancel={editing ? () => setEditing(null) : undefined} />
          </div>
        )}
      </section>

      {(data.isOwner || hasRight(data.myRights, 'MANAGE_PERMISSIONS') || hasRight(data.myRights, 'MANAGE_API_TOKENS')) && (
        <AccessPanel
          details={data}
          readOnly={readOnly}
          onChanged={() => {
            reload();
            setHistoryKey((k) => k + 1);
          }}
        />
      )}

      {hasRight(data.myRights, 'READ_DRAFT') && <HistoryPanel dictionaryId={dictionaryId} refreshKey={historyKey} />}
    </div>
  );
}
