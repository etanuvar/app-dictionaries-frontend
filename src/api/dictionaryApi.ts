import type { GraphQLClient } from './graphqlClient';
import type {
  ApiTokenRight,
  AuditEvent,
  ConfigureImportSourceInput,
  CreateDictionaryInput,
  CreateDictionaryResult,
  CreatedApiToken,
  DictionaryDetails,
  DictionarySummary,
  EntryInput,
  ImportPreviewResult,
  PermissionModule,
  PreviewImportSourceInput,
  PrincipalType,
  Right,
  VersionBump,
} from './types';

const SUMMARY_FIELDS = 'id code name description parentModuleId moduleId scopeKind sourceType isArchived publishedVersion hasDraft ownerUserId';
const TOKEN_FIELDS = 'id parentModuleId name prefix plainTextToken';
const VERSION_FIELDS = 'id version status entries { entryKey code label description sortOrder isActive parentEntryKey }';

export interface DictionaryFilter {
  search?: string;
  parentModuleId?: string;
  moduleId?: string;
}

/** Operacje GraphQL używane przez UI. */
export function createDictionaryApi(gql: GraphQLClient) {
  return {
    async list(filter: DictionaryFilter = {}): Promise<DictionarySummary[]> {
      const data = await gql<{ dictionaries: DictionarySummary[] }>(
        `query($search: String, $parentModuleId: UUID, $moduleId: UUID) {
          dictionaries(search: $search, parentModuleId: $parentModuleId, moduleId: $moduleId) { ${SUMMARY_FIELDS} }
        }`,
        { search: filter.search || null, parentModuleId: filter.parentModuleId ?? null, moduleId: filter.moduleId ?? null },
      );
      return data.dictionaries;
    },

    async details(id: string): Promise<DictionaryDetails | null> {
      const data = await gql<{ dictionary: DictionaryDetails | null }>(
        `query($id: UUID!) {
          dictionary(id: $id) {
            summary { ${SUMMARY_FIELDS} }
            isOwner
            myRights
            permissions { principalType principalId rights }
            tokenGrants { apiTokenId parentModuleId tokenName prefix isActive rights }
            published { ${VERSION_FIELDS} }
            draft { ${VERSION_FIELDS} }
            requiredBump
          }
        }`,
        { id },
      );
      return data.dictionary;
    },

    async history(dictionaryId: string, first = 20): Promise<AuditEvent[]> {
      const data = await gql<{ dictionaryHistory: { items: AuditEvent[] } | null }>(
        `query($id: UUID!, $first: Int!) {
          dictionaryHistory(dictionaryId: $id, first: $first) { items { id eventType dictionaryVersion occurredAt userId userName } }
        }`,
        { id: dictionaryId, first },
      );
      return data.dictionaryHistory?.items ?? [];
    },

    /** Tworzy słownik (bieżący użytkownik = właściciel). Dla nowej aplikacji zwraca jednorazowo wygenerowany token API. */
    async create(input: CreateDictionaryInput): Promise<CreateDictionaryResult> {
      const data = await gql<{ createDictionary: CreateDictionaryResult }>(
        `mutation($input: CreateDictionaryInput!) { createDictionary(input: $input) { id generatedApiToken { ${TOKEN_FIELDS} } } }`,
        { input: { description: null, parentModuleId: null, moduleId: null, parentDictionaryId: null, ...input } },
      );
      return data.createDictionary;
    },

    async upsertEntry(dictionaryId: string, entry: EntryInput): Promise<string> {
      const data = await gql<{ upsertEntry: string }>('mutation($input: UpsertEntryInput!) { upsertEntry(input: $input) }', {
        input: {
          dictionaryId,
          entryKey: entry.entryKey ?? null,
          code: entry.code,
          label: entry.label,
          description: entry.description ?? null,
          sortOrder: entry.sortOrder,
          isActive: entry.isActive,
          validFrom: null,
          validTo: null,
          parentEntryKey: null,
          attributesJson: null,
        },
      });
      return data.upsertEntry;
    },

    async removeEntry(dictionaryId: string, entryKey: string): Promise<void> {
      await gql('mutation($id: UUID!, $key: UUID!) { removeEntry(dictionaryId: $id, entryKey: $key) }', { id: dictionaryId, key: entryKey });
    },

    async discardDraft(dictionaryId: string): Promise<void> {
      await gql('mutation($id: UUID!) { discardDraft(dictionaryId: $id) }', { id: dictionaryId });
    },

    async publish(dictionaryId: string, bump: VersionBump | null, changeNote: string | null): Promise<string> {
      const data = await gql<{ publishDraft: string }>('mutation($input: PublishDraftInput!) { publishDraft(input: $input) }', {
        input: { dictionaryId, bump, changeNote },
      });
      return data.publishDraft;
    },

    async grantPermission(dictionaryId: string, principalType: PrincipalType, principalId: string, rights: Right[]): Promise<void> {
      await gql('mutation($input: GrantPermissionInput!) { grantPermission(input: $input) }', {
        input: { dictionaryId, principalType, principalId, rights },
      });
    },

    async revokePermission(dictionaryId: string, principalType: PrincipalType, principalId: string): Promise<void> {
      await gql('mutation($input: RevokePermissionInput!) { revokePermission(input: $input) }', {
        input: { dictionaryId, principalType, principalId },
      });
    },

    async transferOwnership(dictionaryId: string, newOwnerUserId: string): Promise<void> {
      await gql('mutation($input: TransferOwnershipInput!) { transferOwnership(input: $input) }', {
        input: { dictionaryId, newOwnerUserId },
      });
    },

    async grantTokenAccess(dictionaryId: string, parentModuleId: string, rights: ApiTokenRight[]): Promise<void> {
      await gql('mutation($input: GrantTokenAccessInput!) { grantTokenAccess(input: $input) }', {
        input: { dictionaryId, parentModuleId, rights },
      });
    },

    async revokeTokenAccess(dictionaryId: string, apiTokenId: string): Promise<void> {
      await gql('mutation($input: RevokeTokenAccessInput!) { revokeTokenAccess(input: $input) }', {
        input: { dictionaryId, apiTokenId },
      });
    },

    /** Lista aplikacji i procesów do wyboru w kreatorze importu. */
    async importModules(): Promise<PermissionModule[]> {
      const data = await gql<{ importModules: PermissionModule[] }>(
        `query { importModules { id name subModules { id name } } }`,
      );
      return data.importModules;
    },

    /** Testowe pobranie danych ze źródła – nie zapisuje konfiguracji. */
    async previewImportSource(input: PreviewImportSourceInput): Promise<ImportPreviewResult> {
      const data = await gql<{ previewImportSource: ImportPreviewResult }>(
        `query($input: PreviewImportSourceInput!) {
          previewImportSource(input: $input) {
            rowCount error rows { code label description sortOrder isActive parentCode attributesJson }
          }
        }`,
        { input: { maxRows: 10, ...input } },
      );
      return data.previewImportSource;
    },

    /** Zapisuje konfigurację importu (szyfrowana w bazie). Zwraca id źródła. */
    async configureImportSource(input: ConfigureImportSourceInput): Promise<string> {
      const data = await gql<{ configureImportSource: string }>(
        `mutation($input: ConfigureImportSourceInput!) { configureImportSource(input: $input) }`,
        { input },
      );
      return data.configureImportSource;
    },

    /** Nowa wartość tokenu aplikacji (stara przestaje działać). Zwracana tylko raz. */
    async regenerateApiToken(parentModuleId: string): Promise<CreatedApiToken> {
      const data = await gql<{ regenerateApiToken: CreatedApiToken }>(
        `mutation($m: UUID!) { regenerateApiToken(parentModuleId: $m) { ${TOKEN_FIELDS} } }`,
        { m: parentModuleId },
      );
      return data.regenerateApiToken;
    },
  };
}

export type DictionaryApi = ReturnType<typeof createDictionaryApi>;

/** Właściciel dostaje z API komplet praw w myRights, więc wystarczy sprawdzić listę. */
export const hasRight = (rights: readonly Right[] | undefined, right: Right): boolean => !!rights && rights.includes(right);
