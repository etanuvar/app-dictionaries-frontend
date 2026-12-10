import { http, HttpResponse } from 'msw';
import { ALL_RIGHTS, type AuditEvent, type DictionaryDetails, type DictionaryEntry, type DictionarySummary, type ImportPreviewResult, type PermissionModule, type Permission, type Right, type TokenGrant, type VersionBump } from '../api/types';

export const API = 'https://api.test';

interface Dict {
  summary: DictionarySummary;
  rights: Right[];
  isOwner: boolean;
  permissions: Permission[];
  tokenGrants: TokenGrant[];
  published: DictionaryEntry[] | null;
  draft: DictionaryEntry[] | null;
  history: AuditEvent[];
}

/**
 * Fałszywy backend GraphQL (MSW) – pozwala testować komponenty integracyjnie, przez prawdziwy fetch i klienta GraphQL.
 * Obsługuje podzbiór operacji używanych przez UI, rozpoznając je po nazwie pola.
 */
export class FakeBackend {
  dictionaries: Dict[] = [];
  /** Tokeny aplikacji: ParentModuleId -> id tokenu. */
  tokens = new Map<string, string>();
  /** Lista aplikacji/procesów zwracana przez `importModules`. */
  importModules: PermissionModule[] = [];
  /** Odpowiedź `previewImportSource`. */
  importPreview: ImportPreviewResult = { rows: [], rowCount: 0, error: null };
  /** Zarejestrowane konfiguracje importu. */
  importSources: Array<{
    id: string;
    dictionaryId: string;
    providerType: string;
    configurationJson: string;
    mappingJson: string;
    cronExpression: string;
    publishMode: string;
    isEnabled: boolean;
  }> = [];
  currentUser = 'alice';
  lastAuthHeader: string | null = null;
  /** Błąd dla następnego żądania; z `operation` – dopiero dla tej operacji (żądania w tle, np. historia, go nie przejmą). */
  failNext: { code: string; message: string; operation?: string } | null = null;
  private seq = 0;

  add(
    partial: Partial<DictionarySummary> & { code: string },
    options: { rights?: Right[]; published?: string[]; draft?: string[]; owner?: string; permissions?: Permission[]; tokenGrants?: TokenGrant[] } = {},
  ) {
    const id = `00000000-0000-0000-0000-${String(++this.seq).padStart(12, '0')}`;
    const toEntries = (codes?: string[]) =>
      codes?.map((c, i) => ({ entryKey: `${id}-${c}`, code: c, label: `Etykieta ${c}`, description: null, sortOrder: i, isActive: true, parentEntryKey: null })) ?? null;
    const d: Dict = {
      summary: {
        id,
        name: `Słownik ${partial.code}`,
        description: null,
        parentModuleId: null,
        moduleId: null,
        scopeKind: 'GLOBAL',
        sourceType: 'MANUAL',
        isArchived: false,
        publishedVersion: options.published ? '1.0.0' : null,
        hasDraft: !!options.draft,
        ownerUserId: options.owner ?? this.currentUser,
        ...partial,
      },
      isOwner: (options.owner ?? this.currentUser) === this.currentUser,
      rights: options.rights ?? [...ALL_RIGHTS],
      permissions: options.permissions ?? [],
      tokenGrants: options.tokenGrants ?? [],
      published: toEntries(options.published),
      draft: toEntries(options.draft),
      history: [{ id: 1, eventType: 'DictionaryCreated', dictionaryVersion: null, occurredAt: '2026-12-10T12:00:00Z', userId: 'alice', userName: 'Alice' }],
    };
    this.dictionaries.push(d);
    return d;
  }

  handler = http.post(`${API}/graphql`, async ({ request }) => {
    this.lastAuthHeader = request.headers.get('Authorization');
    const { query, variables } = (await request.json()) as { query: string; variables: Record<string, any> };
    if (this.failNext && query.includes(this.failNext.operation ?? '')) {
      const { code, message } = this.failNext;
      this.failNext = null;
      return HttpResponse.json({ errors: [{ message, extensions: { code } }] });
    }
    const data = this.execute(query, variables ?? {}) as Record<string, unknown> & { __error?: { code: string; message: string } };
    if (data.__error) {
      return HttpResponse.json({ errors: [{ message: data.__error.message, extensions: { code: data.__error.code } }] });
    }
    return HttpResponse.json({ data });
  });

  private grant(app: string, rights: TokenGrant['rights']): TokenGrant {
    const id = this.tokens.get(app)!;
    return { apiTokenId: id, parentModuleId: app, tokenName: `Aplikacja ${app}`, prefix: `pre${id}`, isActive: true, rights };
  }

  private createdToken(app: string) {
    const id = this.tokens.get(app)!;
    return { id, parentModuleId: app, name: `Aplikacja ${app}`, prefix: `pre${id}`, plainTextToken: `pre${id}.secret-${Math.random().toString(36).slice(2, 8)}` };
  }

  private find(id: string): Dict {
    const d = this.dictionaries.find((x) => x.summary.id === id);
    if (!d) throw new Error('not found');
    return d;
  }

  private event(d: Dict, eventType: string, version: string | null = null) {
    d.history.unshift({ id: d.history.length + 1, eventType, dictionaryVersion: version, occurredAt: '2026-12-10T12:00:00Z', userId: 'alice', userName: null });
  }

  private execute(query: string, v: Record<string, any>): unknown {
    if (query.includes('dictionaryHistory(')) {
      return { dictionaryHistory: { items: this.find(v.id).history } };
    }
    if (query.includes('dictionaries(')) {
      const term = (v.search ?? '').toLowerCase();
      return {
        dictionaries: this.dictionaries
          .filter((d) => !term || d.summary.code.toLowerCase().includes(term) || d.summary.name.toLowerCase().includes(term))
          .filter((d) => !v.parentModuleId || d.summary.parentModuleId === v.parentModuleId)
          .map((d) => d.summary),
      };
    }
    if (query.includes('dictionary(')) {
      const d = this.dictionaries.find((x) => x.summary.id === v.id);
      if (!d) return { dictionary: null };
      const details: DictionaryDetails = {
        summary: d.summary,
        isOwner: d.isOwner,
        myRights: d.rights,
        permissions: d.permissions,
        tokenGrants: d.tokenGrants,
        published: d.published && { id: 'p', version: d.summary.publishedVersion, status: 'PUBLISHED', entries: d.published },
        draft: d.draft && { id: 'd', version: null, status: 'DRAFT', entries: d.draft },
        requiredBump: d.draft ? 'MINOR' : null,
      };
      return { dictionary: details };
    }
    if (query.includes('createDictionary(')) {
      const parentModuleId: string | null = v.input.parentModuleId ?? null;
      const moduleId: string | null = v.input.moduleId ?? null;
      const scopeKind = moduleId ? 'PROCESS' : parentModuleId ? 'APPLICATION' : 'GLOBAL';
      const d = this.add({ code: v.input.code, name: v.input.name, parentModuleId, moduleId, scopeKind }, { draft: [] });
      const app: string | null = v.input.parentModuleId;
      let generatedApiToken = null;
      if (app) {
        if (!this.tokens.has(app)) {
          this.tokens.set(app, `tok-${this.tokens.size + 1}`);
          generatedApiToken = this.createdToken(app);
        }
        d.tokenGrants.push(this.grant(app, ['READ_PUBLISHED']));
      }
      return { createDictionary: { id: d.summary.id, generatedApiToken } };
    }
    if (query.includes('grantPermission(')) {
      const d = this.find(v.input.dictionaryId);
      d.permissions = [...d.permissions.filter((p) => p.principalId !== v.input.principalId), { principalType: v.input.principalType, principalId: v.input.principalId, rights: v.input.rights }];
      this.event(d, 'PermissionGranted');
      return { grantPermission: true };
    }
    if (query.includes('revokePermission(')) {
      const d = this.find(v.input.dictionaryId);
      d.permissions = d.permissions.filter((p) => p.principalId !== v.input.principalId);
      return { revokePermission: true };
    }
    if (query.includes('transferOwnership(')) {
      const d = this.find(v.input.dictionaryId);
      d.summary.ownerUserId = v.input.newOwnerUserId;
      d.isOwner = false;
      d.rights = [];
      this.event(d, 'OwnershipTransferred');
      return { transferOwnership: true };
    }
    if (query.includes('grantTokenAccess(')) {
      const d = this.find(v.input.dictionaryId);
      if (!this.tokens.has(v.input.parentModuleId)) {
        return { __error: { code: 'apitoken.not_found', message: 'Aplikacja nie ma jeszcze tokenu API.' } };
      }
      d.tokenGrants = [...d.tokenGrants.filter((g) => g.parentModuleId !== v.input.parentModuleId), this.grant(v.input.parentModuleId, v.input.rights)];
      this.event(d, 'TokenAccessGranted');
      return { grantTokenAccess: true };
    }
    if (query.includes('revokeTokenAccess(')) {
      const d = this.find(v.input.dictionaryId);
      d.tokenGrants = d.tokenGrants.filter((g) => g.apiTokenId !== v.input.apiTokenId);
      return { revokeTokenAccess: true };
    }
    if (query.includes('regenerateApiToken(')) {
      if (!this.tokens.has(v.m)) this.tokens.set(v.m, `tok-${this.tokens.size + 1}`);
      return { regenerateApiToken: this.createdToken(v.m) };
    }
    if (query.includes('upsertEntry(')) {
      const d = this.find(v.input.dictionaryId);
      d.draft ??= [...(d.published ?? [])];
      d.summary.hasDraft = true;
      const key = v.input.entryKey ?? `${d.summary.id}-${v.input.code}`;
      const entry = { entryKey: key, code: v.input.code, label: v.input.label, description: null, sortOrder: v.input.sortOrder, isActive: v.input.isActive, parentEntryKey: null };
      d.draft = [...d.draft.filter((e) => e.entryKey !== key), entry];
      this.event(d, v.input.entryKey ? 'DictionaryEntryUpdated' : 'DictionaryEntryAdded');
      return { upsertEntry: key };
    }
    if (query.includes('removeEntry(')) {
      const d = this.find(v.id);
      d.draft = (d.draft ?? d.published ?? []).filter((e) => e.entryKey !== v.key);
      d.summary.hasDraft = true;
      this.event(d, 'DictionaryEntryRemoved');
      return { removeEntry: true };
    }
    if (query.includes('discardDraft(')) {
      const d = this.find(v.id);
      d.draft = null;
      d.summary.hasDraft = false;
      return { discardDraft: true };
    }
    if (query.includes('publishDraft(')) {
      const d = this.find(v.input.dictionaryId);
      const bump: VersionBump = v.input.bump ?? 'MINOR';
      const [maj, min, pat] = (d.summary.publishedVersion ?? '0.0.0').split('.').map(Number);
      const next = !d.summary.publishedVersion ? '1.0.0' : bump === 'MAJOR' ? `${maj + 1}.0.0` : bump === 'MINOR' ? `${maj}.${min + 1}.0` : `${maj}.${min}.${pat + 1}`;
      d.published = d.draft;
      d.draft = null;
      d.summary.publishedVersion = next;
      d.summary.hasDraft = false;
      this.event(d, 'DictionaryVersionPublished', next);
      return { publishDraft: next };
    }
    if (query.includes('importModules')) {
      return { importModules: this.importModules };
    }
    if (query.includes('previewImportSource(')) {
      return { previewImportSource: this.importPreview };
    }
    if (query.includes('configureImportSource(')) {
      const id = `src-${this.importSources.length + 1}`;
      this.importSources.push({
        id,
        dictionaryId: v.input.dictionaryId,
        providerType: v.input.providerType,
        configurationJson: v.input.configurationJson,
        mappingJson: v.input.mappingJson,
        cronExpression: v.input.cronExpression,
        publishMode: v.input.publishMode,
        isEnabled: v.input.isEnabled,
      });
      return { configureImportSource: id };
    }
    throw new Error(`Nieobsłużone zapytanie: ${query}`);
  }
}
