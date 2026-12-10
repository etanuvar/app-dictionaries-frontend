import { useState, type FormEvent } from 'react';
import { useDictionaryApi } from '../api/ApiContext';
import { hasRight } from '../api/dictionaryApi';
import {
  ALL_RIGHTS,
  ALL_TOKEN_RIGHTS,
  type ApiTokenRight,
  type CreatedApiToken,
  type DictionaryDetails,
  type PrincipalType,
  type Right,
} from '../api/types';
import { TokenSecret } from './TokenSecret';
import { errorMessage } from './useAsync';

export const rightLabels: Record<Right, string> = {
  READ_DRAFT: 'Podgląd draftu',
  EDIT_ENTRIES: 'Edycja wpisów',
  EDIT_METADATA: 'Edycja metadanych',
  PUBLISH: 'Publikacja',
  MANAGE_API_TOKENS: 'Tokeny API',
  MANAGE_PERMISSIONS: 'Uprawnienia',
};

export const tokenRightLabels: Record<ApiTokenRight, string> = {
  READ_PUBLISHED: 'Odczyt opublikowanej',
  READ_VERSIONS: 'Odczyt archiwalnych',
  READ_DRAFT: 'Odczyt draftu',
};

function toggle<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}

export interface AccessPanelProps {
  details: DictionaryDetails;
  readOnly?: boolean;
  onChanged: () => void;
}

/**
 * Właściciel, uprawnienia użytkowników/grup i dostęp tokenów API aplikacji do słownika.
 * Słowniki globalne są zawsze czytelne dla każdego tokenu – tu konfiguruje się dostęp dodatkowy.
 */
export function AccessPanel({ details, readOnly = false, onChanged }: AccessPanelProps) {
  const api = useDictionaryApi();
  const id = details.summary.id;
  const canPermissions = !readOnly && hasRight(details.myRights, 'MANAGE_PERMISSIONS');
  const canTokens = !readOnly && hasRight(details.myRights, 'MANAGE_API_TOKENS');
  const canTransfer = !readOnly && details.isOwner;

  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [secret, setSecret] = useState<CreatedApiToken | null>(null);
  const [newOwner, setNewOwner] = useState('');
  const [principalType, setPrincipalType] = useState<PrincipalType>('USER');
  const [principalId, setPrincipalId] = useState('');
  const [rights, setRights] = useState<Right[]>(['READ_DRAFT']);
  const [tokenModule, setTokenModule] = useState(details.summary.parentModuleId ?? '');
  const [tokenRights, setTokenRights] = useState<ApiTokenRight[]>(['READ_PUBLISHED']);

  async function run(action: () => Promise<unknown>, success: string) {
    setMessage(null);
    try {
      await action();
      setMessage({ kind: 'success', text: success });
      onChanged();
    } catch (e) {
      setMessage({ kind: 'error', text: errorMessage(e) });
    }
  }

  const submitTransfer = (e: FormEvent) => {
    e.preventDefault();
    void run(() => api.transferOwnership(id, newOwner.trim()), 'Przekazano własność słownika.');
  };

  const submitPermission = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await api.grantPermission(id, principalType, principalId.trim(), rights);
      setPrincipalId('');
    }, 'Zapisano uprawnienia.');
  };

  const submitTokenGrant = (e: FormEvent) => {
    e.preventDefault();
    void run(() => api.grantTokenAccess(id, tokenModule.trim(), tokenRights), 'Zapisano dostęp tokenu.');
  };

  return (
    <section className="dict-card" aria-label="Dostęp">
      <h2>Dostęp</h2>
      {message && (
        <div className={`dict-alert dict-alert--${message.kind}`} role={message.kind === 'error' ? 'alert' : 'status'}>
          {message.text}
        </div>
      )}
      {secret && <TokenSecret token={secret} onDismiss={() => setSecret(null)} />}

      <h3>Właściciel</h3>
      <p>
        <strong>{details.summary.ownerUserId}</strong>
        {details.isOwner && <> <span className="dict-badge">to Ty</span></>}
      </p>
      {canTransfer && (
        <form className="dict-form" onSubmit={submitTransfer} aria-label="Przekaż własność">
          <label className="dict-field">
            Nowy właściciel (UserId)
            <input className="dict-input" value={newOwner} onChange={(e) => setNewOwner(e.target.value)} required />
          </label>
          <button className="dict-btn" type="submit" disabled={!newOwner.trim()}>
            Przekaż własność
          </button>
        </form>
      )}

      <h3>Uprawnienia użytkowników i grup</h3>
      <table className="dict-table">
        <thead>
          <tr>
            <th>Typ</th>
            <th>Identyfikator</th>
            <th>Uprawnienia</th>
            {canPermissions && <th aria-label="Akcje" />}
          </tr>
        </thead>
        <tbody>
          {details.permissions.map((p) => (
            <tr key={`${p.principalType}:${p.principalId}`}>
              <td>{p.principalType === 'GROUP' ? 'Grupa' : 'Użytkownik'}</td>
              <td>{p.principalId}</td>
              <td>{p.rights.map((r) => rightLabels[r]).join(', ')}</td>
              {canPermissions && (
                <td>
                  <button
                    className="dict-btn dict-btn--danger"
                    type="button"
                    aria-label={`Odbierz ${p.principalId}`}
                    onClick={() => void run(() => api.revokePermission(id, p.principalType, p.principalId), 'Odebrano uprawnienia.')}
                  >
                    Odbierz
                  </button>
                </td>
              )}
            </tr>
          ))}
          {details.permissions.length === 0 && (
            <tr>
              <td colSpan={canPermissions ? 4 : 3} className="dict-muted">Tylko właściciel.</td>
            </tr>
          )}
        </tbody>
      </table>
      {canPermissions && (
        <form className="dict-form" onSubmit={submitPermission} aria-label="Nadaj uprawnienia">
          <label className="dict-field">
            Typ
            <select className="dict-input" value={principalType} onChange={(e) => setPrincipalType(e.target.value as PrincipalType)}>
              <option value="USER">Użytkownik (UserId)</option>
              <option value="GROUP">Grupa (GUID)</option>
            </select>
          </label>
          <label className="dict-field">
            Identyfikator
            <input className="dict-input" value={principalId} onChange={(e) => setPrincipalId(e.target.value)} required />
          </label>
          <fieldset className="dict-checks">
            <legend>Uprawnienia</legend>
            {ALL_RIGHTS.map((r) => (
              <label key={r}>
                <input type="checkbox" checked={rights.includes(r)} onChange={() => setRights(toggle(rights, r))} /> {rightLabels[r]}
              </label>
            ))}
          </fieldset>
          <button className="dict-btn dict-btn--primary" type="submit" disabled={!principalId.trim() || rights.length === 0}>
            Nadaj
          </button>
        </form>
      )}

      <h3>Tokeny API</h3>
      <p className="dict-muted">Każdy token może czytać opublikowane słowniki globalne. Tu ustawiasz, co token danej aplikacji może w tym słowniku.</p>
      <table className="dict-table">
        <thead>
          <tr>
            <th>Aplikacja (ParentModuleId)</th>
            <th>Token</th>
            <th>Może</th>
            {canTokens && <th aria-label="Akcje" />}
          </tr>
        </thead>
        <tbody>
          {details.tokenGrants.map((g) => (
            <tr key={g.apiTokenId}>
              <td>{g.parentModuleId}</td>
              <td>
                {g.prefix}… {!g.isActive && <span className="dict-badge dict-badge--muted">unieważniony</span>}
              </td>
              <td>{g.rights.map((r) => tokenRightLabels[r]).join(', ')}</td>
              {canTokens && (
                <td>
                  <button
                    className="dict-btn"
                    type="button"
                    aria-label={`Nowy token ${g.parentModuleId}`}
                    onClick={() => void run(async () => setSecret(await api.regenerateApiToken(g.parentModuleId)), 'Wygenerowano nową wartość tokenu.')}
                  >
                    Wygeneruj nowy
                  </button>{' '}
                  <button
                    className="dict-btn dict-btn--danger"
                    type="button"
                    aria-label={`Odbierz dostęp ${g.parentModuleId}`}
                    onClick={() => void run(() => api.revokeTokenAccess(id, g.apiTokenId), 'Odebrano dostęp tokenu.')}
                  >
                    Odbierz
                  </button>
                </td>
              )}
            </tr>
          ))}
          {details.tokenGrants.length === 0 && (
            <tr>
              <td colSpan={canTokens ? 4 : 3} className="dict-muted">Brak tokenów z dostępem.</td>
            </tr>
          )}
        </tbody>
      </table>
      {canTokens && (
        <form className="dict-form" onSubmit={submitTokenGrant} aria-label="Dostęp tokenu">
          <label className="dict-field">
            ParentModuleId aplikacji
            <input className="dict-input" value={tokenModule} onChange={(e) => setTokenModule(e.target.value)} required />
          </label>
          <fieldset className="dict-checks">
            <legend>Token może</legend>
            {ALL_TOKEN_RIGHTS.map((r) => (
              <label key={r}>
                <input type="checkbox" checked={tokenRights.includes(r)} onChange={() => setTokenRights(toggle(tokenRights, r))} /> {tokenRightLabels[r]}
              </label>
            ))}
          </fieldset>
          <button className="dict-btn dict-btn--primary" type="submit" disabled={!tokenModule.trim() || tokenRights.length === 0}>
            Zapisz dostęp
          </button>
        </form>
      )}
    </section>
  );
}
