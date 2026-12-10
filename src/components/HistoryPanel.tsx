import { useDictionaryApi } from '../api/ApiContext';
import { useAsync } from './useAsync';

const eventLabels: Record<string, string> = {
  DictionaryCreated: 'Utworzono słownik',
  DictionaryMetadataUpdated: 'Zmieniono metadane',
  DraftCreated: 'Utworzono wersję roboczą',
  DraftDiscarded: 'Odrzucono wersję roboczą',
  DictionaryEntryAdded: 'Dodano wpis',
  DictionaryEntryUpdated: 'Zmieniono wpis',
  DictionaryEntryRemoved: 'Usunięto wpis',
  DictionaryVersionPublished: 'Opublikowano wersję',
  PermissionGranted: 'Nadano uprawnienie',
  PermissionRevoked: 'Odebrano uprawnienie',
  OwnershipTransferred: 'Przekazano własność',
  TokenAccessGranted: 'Nadano dostęp tokenowi API',
  TokenAccessRevoked: 'Odebrano dostęp tokenowi API',
};

export function HistoryPanel({ dictionaryId, refreshKey = 0 }: { dictionaryId: string; refreshKey?: number }) {
  const api = useDictionaryApi();
  const { data, error } = useAsync(() => api.history(dictionaryId), [api, dictionaryId, refreshKey]);

  return (
    <section className="dict-card" aria-label="Historia zmian">
      <h2>Historia zmian</h2>
      {error && <div className="dict-alert dict-alert--error" role="alert">{error}</div>}
      {data?.length === 0 && <p className="dict-muted">Brak zdarzeń do wyświetlenia.</p>}
      <ul className="dict-list">
        {data?.map((e) => (
          <li key={e.id} style={{ padding: 'var(--dict-space-2) 0' }}>
            <strong>{eventLabels[e.eventType] ?? e.eventType}</strong>
            {e.dictionaryVersion && <> <span className="dict-badge">v{e.dictionaryVersion}</span></>}
            <div className="dict-muted">
              {new Date(e.occurredAt).toLocaleString('pl-PL')} · {e.userName ?? e.userId}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
