import { useMemo, useState } from 'react';
import { useDictionaryApi } from '../api/ApiContext';
import type {
  ImportPreviewResult,
  ImportProviderType,
  ImportPublishMode,
  PermissionModule,
} from '../api/types';
import { useAsync, errorMessage } from './useAsync';

export interface ImportWizardProps {
  onConfigured: (dictionaryId: string, importSourceId: string) => void;
  onCancel: () => void;
}

interface HttpConfig {
  url: string;
  itemsPath: string;
  headersText: string; // "Name: value" per line
}

interface SqlConfig {
  connectionString: string;
  query: string;
  commandTimeoutSeconds: number;
}

interface HttpMapping {
  code: string;
  label: string;
  description: string;
  parentCode: string;
}

interface SqlMapping {
  code: string;
  label: string;
  description: string;
  parentCode: string;
}

const defaultHttp: HttpConfig = { url: '', itemsPath: 'items', headersText: '' };
const defaultSql: SqlConfig = { connectionString: '', query: 'SELECT code, label FROM dbo.Codes', commandTimeoutSeconds: 30 };
const defaultHttpMap: HttpMapping = { code: 'id', label: 'name', description: '', parentCode: '' };
const defaultSqlMap: SqlMapping = { code: 'code', label: 'label', description: '', parentCode: '' };

type Step = 'provider' | 'scope' | 'config' | 'preview' | 'save';

function parseHeaders(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const idx = trimmed.indexOf(':');
    if (idx <= 0) continue;
    result[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
  }
  return result;
}

function buildConfigurationJson(provider: ImportProviderType, http: HttpConfig, sql: SqlConfig): string {
  if (provider === 'http-json') {
    const headers = parseHeaders(http.headersText);
    return JSON.stringify({
      url: http.url,
      itemsPath: http.itemsPath || null,
      headers: Object.keys(headers).length ? headers : null,
    });
  }
  return JSON.stringify({
    connectionString: sql.connectionString,
    query: sql.query,
    commandTimeoutSeconds: sql.commandTimeoutSeconds,
  });
}

function buildMappingJson(provider: ImportProviderType, http: HttpMapping, sql: SqlMapping): string {
  const mapping = provider === 'http-json' ? http : sql;
  return JSON.stringify({
    code: mapping.code,
    label: mapping.label,
    description: mapping.description || null,
    parentCode: mapping.parentCode || null,
  });
}

/** Wieloetapowy kreator konfiguracji importu słownika z zewnętrznego źródła. */
export function ImportWizard({ onConfigured, onCancel }: ImportWizardProps) {
  const api = useDictionaryApi();
  const [step, setStep] = useState<Step>('provider');
  const [provider, setProvider] = useState<ImportProviderType>('http-json');

  // Zakres
  const [scopeKind, setScopeKind] = useState<'GLOBAL' | 'APPLICATION' | 'PROCESS'>('GLOBAL');
  const [parentModuleId, setParentModuleId] = useState('');
  const [moduleId, setModuleId] = useState('');

  // Konfiguracja
  const [http, setHttp] = useState<HttpConfig>(defaultHttp);
  const [sql, setSql] = useState<SqlConfig>(defaultSql);
  const [httpMap, setHttpMap] = useState<HttpMapping>(defaultHttpMap);
  const [sqlMap, setSqlMap] = useState<SqlMapping>(defaultSqlMap);

  // Słownik
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [cron, setCron] = useState('0 * * * *');
  const [publishMode, setPublishMode] = useState<ImportPublishMode>('LEAVE_DRAFT');
  const [syncEnabled, setSyncEnabled] = useState(false);

  // Podgląd
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Zapis
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const modules = useAsync<PermissionModule[]>(() => api.importModules(), []);

  const selectedParent = parentModuleId || null;
  const configurationJson = useMemo(() => buildConfigurationJson(provider, http, sql), [provider, http, sql]);
  const mappingJson = useMemo(() => buildMappingJson(provider, httpMap, sqlMap), [provider, httpMap, sqlMap]);

  const canPreview =
    provider === 'http-json' ? http.url.trim().length > 0 : sql.connectionString.trim().length > 0 && sql.query.trim().length > 0;

  async function runPreview() {
    setPreviewing(true);
    setPreviewError(null);
    try {
      const result = await api.previewImportSource({
        providerType: provider,
        configurationJson,
        mappingJson,
        parentModuleId: selectedParent,
        maxRows: 10,
      });
      setPreview(result);
      if (result.error) {
        setPreviewError(result.error);
      }
    } catch (e) {
      setPreviewError(errorMessage(e));
    } finally {
      setPreviewing(false);
    }
  }

  async function save() {
    setSaving(true);
    setSaveError(null);
    try {
      const created = await api.create({
        code: code.trim(),
        name: name.trim(),
        parentModuleId: scopeKind === 'GLOBAL' ? null : parentModuleId || null,
        moduleId: scopeKind === 'PROCESS' ? moduleId || null : null,
      });
      const sourceId = await api.configureImportSource({
        dictionaryId: created.id,
        providerType: provider,
        configurationJson,
        mappingJson,
        cronExpression: cron,
        publishMode,
        isEnabled: syncEnabled,
      });
      onConfigured(created.id, sourceId);
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const scopeModule = modules.data?.find((m) => m.id === parentModuleId);

  return (
    <section className="dict-card dict-wizard" aria-label="Kreator importu słownika">
      <header className="dict-wizard__header">
        <h2>Kreator importu słownika</h2>
        <nav className="dict-wizard__steps" aria-label="Etapy">
          {(['provider', 'scope', 'config', 'preview', 'save'] as Step[]).map((s, i) => (
            <span key={s} className={`dict-wizard__step${s === step ? ' is-active' : ''}`}>{i + 1}. {stepLabel(s)}</span>
          ))}
        </nav>
      </header>

      {step === 'provider' && (
        <div className="dict-form">
          <p>Wybierz źródło, z którego będą pobierane wpisy słownika.</p>
          <label className="dict-field">
            <input type="radio" name="provider" checked={provider === 'http-json'} onChange={() => setProvider('http-json')} />
            HTTP API (JSON)
          </label>
          <label className="dict-field">
            <input type="radio" name="provider" checked={provider === 'sql-server'} onChange={() => setProvider('sql-server')} />
            MS SQL (baza danych)
          </label>
          <div className="dict-actions">
            <button className="dict-btn" type="button" onClick={onCancel}>Anuluj</button>
            <button className="dict-btn dict-btn--primary" type="button" onClick={() => setStep('scope')}>Dalej</button>
          </div>
        </div>
      )}

      {step === 'scope' && (
        <div className="dict-form">
          <p>Wskaż zakres słownika. Lista aplikacji i procesów pochodzi z mikroserwisu uprawnień.</p>
          <label className="dict-field">
            <input type="radio" name="scope" checked={scopeKind === 'GLOBAL'} onChange={() => setScopeKind('GLOBAL')} /> Globalny
          </label>
          <label className="dict-field">
            <input type="radio" name="scope" checked={scopeKind === 'APPLICATION'} onChange={() => setScopeKind('APPLICATION')} /> Aplikacja
          </label>
          <label className="dict-field">
            <input type="radio" name="scope" checked={scopeKind === 'PROCESS'} onChange={() => setScopeKind('PROCESS')} /> Aplikacja i proces
          </label>

          {(scopeKind === 'APPLICATION' || scopeKind === 'PROCESS') && (
            <>
              {modules.loading && <p className="dict-muted">Pobieram listę aplikacji…</p>}
              {modules.error && <p className="dict-alert dict-alert--error">{modules.error}</p>}
              {modules.data && modules.data.length > 0 ? (
                <label className="dict-field">
                  Aplikacja (module)
                  <select className="dict-input" value={parentModuleId} onChange={(e) => { setParentModuleId(e.target.value); setModuleId(''); }}>
                    <option value="">— wybierz —</option>
                    {modules.data.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </label>
              ) : (
                modules.data && (
                  <label className="dict-field">
                    Identyfikator aplikacji (GUID)
                    <input className="dict-input" value={parentModuleId} onChange={(e) => setParentModuleId(e.target.value)} />
                  </label>
                )
              )}
            </>
          )}

          {scopeKind === 'PROCESS' && (
            scopeModule && scopeModule.subModules.length > 0 ? (
              <label className="dict-field">
                Proces (subModule)
                <select className="dict-input" value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
                  <option value="">— wybierz —</option>
                  {scopeModule.subModules.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="dict-field">
                Identyfikator procesu (GUID)
                <input className="dict-input" value={moduleId} onChange={(e) => setModuleId(e.target.value)} />
              </label>
            )
          )}

          <div className="dict-actions">
            <button className="dict-btn" type="button" onClick={() => setStep('provider')}>Wstecz</button>
            <button className="dict-btn dict-btn--primary" type="button" onClick={() => setStep('config')}
              disabled={(scopeKind !== 'GLOBAL' && !parentModuleId) || (scopeKind === 'PROCESS' && !moduleId)}>
              Dalej
            </button>
          </div>
        </div>
      )}

      {step === 'config' && (
        <div className="dict-form">
          {provider === 'http-json' ? (
            <>
              <label className="dict-field">URL<input className="dict-input" value={http.url} onChange={(e) => setHttp({ ...http, url: e.target.value })} /></label>
              <label className="dict-field">Ścieżka do tablicy w JSON (np. <code>data.items</code>)
                <input className="dict-input" value={http.itemsPath} onChange={(e) => setHttp({ ...http, itemsPath: e.target.value })} /></label>
              <label className="dict-field">Nagłówki (po jednym w wierszu: <code>Name: value</code>)
                <textarea className="dict-input" rows={3} value={http.headersText} onChange={(e) => setHttp({ ...http, headersText: e.target.value })} /></label>
              <fieldset className="dict-fieldset"><legend>Mapowanie pól</legend>
                <label className="dict-field">Pole kodu<input className="dict-input" value={httpMap.code} onChange={(e) => setHttpMap({ ...httpMap, code: e.target.value })} /></label>
                <label className="dict-field">Pole etykiety<input className="dict-input" value={httpMap.label} onChange={(e) => setHttpMap({ ...httpMap, label: e.target.value })} /></label>
                <label className="dict-field">Pole opisu (opcjonalne)<input className="dict-input" value={httpMap.description} onChange={(e) => setHttpMap({ ...httpMap, description: e.target.value })} /></label>
                <label className="dict-field">Pole kodu rodzica (opcjonalne)<input className="dict-input" value={httpMap.parentCode} onChange={(e) => setHttpMap({ ...httpMap, parentCode: e.target.value })} /></label>
              </fieldset>
            </>
          ) : (
            <>
              <label className="dict-field">Connection string<input className="dict-input" value={sql.connectionString} onChange={(e) => setSql({ ...sql, connectionString: e.target.value })} /></label>
              <label className="dict-field">Zapytanie SQL<textarea className="dict-input" rows={4} value={sql.query} onChange={(e) => setSql({ ...sql, query: e.target.value })} /></label>
              <label className="dict-field">Timeout (s)<input className="dict-input" type="number" min={1} value={sql.commandTimeoutSeconds}
                onChange={(e) => setSql({ ...sql, commandTimeoutSeconds: Number(e.target.value) || 30 })} /></label>
              <fieldset className="dict-fieldset"><legend>Mapowanie kolumn</legend>
                <label className="dict-field">Kolumna kodu<input className="dict-input" value={sqlMap.code} onChange={(e) => setSqlMap({ ...sqlMap, code: e.target.value })} /></label>
                <label className="dict-field">Kolumna etykiety<input className="dict-input" value={sqlMap.label} onChange={(e) => setSqlMap({ ...sqlMap, label: e.target.value })} /></label>
                <label className="dict-field">Kolumna opisu (opcjonalne)<input className="dict-input" value={sqlMap.description} onChange={(e) => setSqlMap({ ...sqlMap, description: e.target.value })} /></label>
                <label className="dict-field">Kolumna kodu rodzica (opcjonalne)<input className="dict-input" value={sqlMap.parentCode} onChange={(e) => setSqlMap({ ...sqlMap, parentCode: e.target.value })} /></label>
              </fieldset>
            </>
          )}

          <div className="dict-actions">
            <button className="dict-btn" type="button" onClick={() => setStep('scope')}>Wstecz</button>
            <button className="dict-btn dict-btn--primary" type="button" onClick={() => setStep('preview')} disabled={!canPreview}>
              Dalej
            </button>
          </div>
        </div>
      )}

      {step === 'preview' && (
        <div className="dict-form">
          <p>Pobierz testowo pierwsze 10 rekordów ze źródła. Nic nie zostanie zapisane.</p>
          <div className="dict-actions">
            <button className="dict-btn" type="button" onClick={() => setStep('config')}>Wstecz</button>
            <button className="dict-btn dict-btn--primary" type="button" onClick={runPreview} disabled={previewing}>
              {previewing ? 'Pobieram…' : 'Pobierz podgląd'}
            </button>
            <button className="dict-btn" type="button" onClick={() => setStep('save')}>Dalej</button>
          </div>
          {previewError && <div className="dict-alert dict-alert--error" role="alert">{previewError}</div>}
          {preview && preview.rows.length > 0 && (
            <table className="dict-table" aria-label="Podgląd importu">
              <thead><tr><th>Kod</th><th>Etykieta</th><th>Opis</th><th>Kod rodzica</th></tr></thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.code}>
                    <td>{r.code}</td><td>{r.label}</td><td>{r.description ?? ''}</td><td>{r.parentCode ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {preview && preview.rows.length === 0 && !preview.error && (
            <p className="dict-muted">Brak wierszy w odpowiedzi.</p>
          )}
        </div>
      )}

      {step === 'save' && (
        <div className="dict-form">
          <label className="dict-field">Kod słownika<input className="dict-input" value={code} onChange={(e) => setCode(e.target.value)} /></label>
          <label className="dict-field">Nazwa<input className="dict-input" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="dict-field">Harmonogram (cron 5/6-polowy)<input className="dict-input" value={cron} onChange={(e) => setCron(e.target.value)} /></label>
          <label className="dict-field">Tryb publikacji
            <select className="dict-input" value={publishMode} onChange={(e) => setPublishMode(e.target.value as ImportPublishMode)}>
              <option value="LEAVE_DRAFT">Zostaw jako draft</option>
              <option value="AUTO_PUBLISH">Publikuj automatycznie</option>
            </select>
          </label>
          <label className="dict-field dict-checkbox">
            <input type="checkbox" checked={syncEnabled} onChange={(e) => setSyncEnabled(e.target.checked)} />
            Włącz synchronizację od razu (można włączyć później)
          </label>
          {saveError && <div className="dict-alert dict-alert--error" role="alert">{saveError}</div>}
          <div className="dict-actions">
            <button className="dict-btn" type="button" onClick={() => setStep('preview')}>Wstecz</button>
            <button
              className="dict-btn dict-btn--primary"
              type="button"
              onClick={save}
              disabled={saving || !code.trim() || !name.trim()}
            >
              {saving ? 'Zapisuję…' : 'Zapisz konfigurację'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function stepLabel(s: Step): string {
  switch (s) {
    case 'provider': return 'Źródło';
    case 'scope': return 'Zakres';
    case 'config': return 'Konfiguracja';
    case 'preview': return 'Podgląd';
    case 'save': return 'Zapis';
  }
}
