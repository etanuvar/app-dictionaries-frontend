import { useState } from 'react';
import { ApiProvider } from '../api/ApiContext';
import type { ThemeOverrides } from '../theme/theme';
import { CreateDictionaryForm } from './CreateDictionaryForm';
import { DictionaryEditor } from './DictionaryEditor';
import { DictionaryList } from './DictionaryList';
import { ImportWizard } from './ImportWizard';
import { ThemeRoot } from './ThemeRoot';

/** Kontrakt komponentu osadzanego jako mikro-frontend. */
export interface DictionaryManagerProps {
  apiBaseUrl: string;
  /** Token dostarcza aplikacja-host (ten sam IdP); MFE nie loguje się samodzielnie. */
  getAccessToken: () => Promise<string | null | undefined>;
  /** Zawężenie do słowników aplikacji. */
  parentModuleId?: string;
  /** Zawężenie do słowników procesu (wymaga parentModuleId). */
  moduleId?: string;
  readOnly?: boolean;
  /** Nadpisania tokenów motywu (np. kolor wiodący hosta). */
  theme?: ThemeOverrides;
  title?: string;
}

export function DictionaryManager({ apiBaseUrl, getAccessToken, parentModuleId, moduleId, readOnly = false, theme, title = 'Słowniki' }: DictionaryManagerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [tab, setTab] = useState<'dictionaries' | 'import'>('dictionaries');
  const refresh = () => setRefreshKey((k) => k + 1);

  return (
    <ThemeRoot theme={theme}>
      <ApiProvider apiBaseUrl={apiBaseUrl} getAccessToken={getAccessToken}>
        <header className="dict-header">
          <h1>{title}</h1>
          {!readOnly && (
            <nav className="dict-tabs" role="tablist" aria-label="Widoki modułu słowników">
              <button role="tab" aria-selected={tab === 'dictionaries'} className={`dict-tab${tab === 'dictionaries' ? ' is-active' : ''}`}
                onClick={() => setTab('dictionaries')}>Słowniki</button>
              <button role="tab" aria-selected={tab === 'import'} className={`dict-tab${tab === 'import' ? ' is-active' : ''}`}
                onClick={() => setTab('import')}>Import ze źródła</button>
            </nav>
          )}
        </header>
        {tab === 'import' && !readOnly ? (
          <ImportWizard
            onConfigured={(id) => {
              setSelectedId(id);
              setTab('dictionaries');
              refresh();
            }}
            onCancel={() => setTab('dictionaries')}
          />
        ) : (
        <div className="dict-layout">
          <div>
            <DictionaryList
              parentModuleId={parentModuleId}
              moduleId={moduleId}
              selectedId={selectedId}
              onSelect={(d) => setSelectedId(d.id)}
              refreshKey={refreshKey}
            />
            {!readOnly && (
              <div style={{ marginTop: 'var(--dict-space-4)' }}>
                <CreateDictionaryForm
                  parentModuleId={parentModuleId}
                  moduleId={moduleId}
                  onCreated={(id) => {
                    setSelectedId(id);
                    refresh();
                  }}
                />
              </div>
            )}
          </div>
          <div>
            {selectedId ? (
              <DictionaryEditor key={selectedId} dictionaryId={selectedId} readOnly={readOnly} onChanged={refresh} />
            ) : (
              <p className="dict-card dict-muted">Wybierz słownik z listy.</p>
            )}
          </div>
        </div>
        )}
      </ApiProvider>
    </ThemeRoot>
  );
}
