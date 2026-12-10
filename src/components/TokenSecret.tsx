import type { CreatedApiToken } from '../api/types';

/** Jednorazowe pokazanie wartości tokenu API – po zamknięciu nie da się jej odczytać ponownie. */
export function TokenSecret({ token, onDismiss }: { token: CreatedApiToken; onDismiss: () => void }) {
  return (
    <div className="dict-alert dict-alert--success" role="status" aria-label="Nowy token API">
      <p>
        Token API aplikacji <strong>{token.parentModuleId}</strong> – skopiuj go teraz, nie zostanie pokazany ponownie.
        Usługi przekazują go w nagłówku <code>X-Api-Key</code>.
      </p>
      <input className="dict-input dict-secret" aria-label="Wartość tokenu" readOnly value={token.plainTextToken} onFocus={(e) => e.target.select()} />
      <div className="dict-toolbar">
        <button
          className="dict-btn"
          type="button"
          onClick={() => void navigator.clipboard?.writeText(token.plainTextToken)}
        >
          Kopiuj
        </button>
        <button className="dict-btn" type="button" onClick={onDismiss}>
          Zamknij
        </button>
      </div>
    </div>
  );
}
