export type ScopeKind = 'GLOBAL' | 'APPLICATION' | 'PROCESS';
export type VersionStatus = 'DRAFT' | 'PUBLISHED' | 'SUPERSEDED';
export type VersionBump = 'NONE' | 'PATCH' | 'MINOR' | 'MAJOR';
export type SourceType = 'MANUAL' | 'IMPORTED';
export type Right =
  | 'READ_DRAFT'
  | 'EDIT_ENTRIES'
  | 'EDIT_METADATA'
  | 'PUBLISH'
  | 'MANAGE_API_TOKENS'
  | 'MANAGE_PERMISSIONS';

export const ALL_RIGHTS: readonly Right[] = ['READ_DRAFT', 'EDIT_ENTRIES', 'EDIT_METADATA', 'PUBLISH', 'MANAGE_API_TOKENS', 'MANAGE_PERMISSIONS'];

/** Co może token API aplikacji w danym słowniku. */
export type ApiTokenRight = 'READ_PUBLISHED' | 'READ_VERSIONS' | 'READ_DRAFT';

export const ALL_TOKEN_RIGHTS: readonly ApiTokenRight[] = ['READ_PUBLISHED', 'READ_VERSIONS', 'READ_DRAFT'];

export type PrincipalType = 'USER' | 'GROUP';

export interface DictionarySummary {
  id: string;
  code: string;
  name: string;
  description: string | null;
  parentModuleId: string | null;
  moduleId: string | null;
  scopeKind: ScopeKind;
  sourceType: SourceType;
  isArchived: boolean;
  publishedVersion: string | null;
  hasDraft: boolean;
  ownerUserId: string;
}

export interface DictionaryEntry {
  entryKey: string;
  code: string;
  label: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  parentEntryKey: string | null;
}

export interface DictionaryVersion {
  id: string;
  version: string | null;
  status: VersionStatus;
  entries: DictionaryEntry[];
}

export interface Permission {
  principalType: PrincipalType;
  principalId: string;
  rights: Right[];
}

export interface TokenGrant {
  apiTokenId: string;
  parentModuleId: string;
  tokenName: string;
  prefix: string;
  isActive: boolean;
  rights: ApiTokenRight[];
}

/** Jawna wartość tokenu – zwracana przez API tylko raz (przy utworzeniu / regeneracji). */
export interface CreatedApiToken {
  id: string;
  parentModuleId: string;
  name: string;
  prefix: string;
  plainTextToken: string;
}

export interface CreateDictionaryResult {
  id: string;
  generatedApiToken: CreatedApiToken | null;
}

export interface DictionaryDetails {
  summary: DictionarySummary;
  isOwner: boolean;
  myRights: Right[];
  permissions: Permission[];
  tokenGrants: TokenGrant[];
  published: DictionaryVersion | null;
  draft: DictionaryVersion | null;
  requiredBump: VersionBump | null;
}

export interface AuditEvent {
  id: number;
  eventType: string;
  dictionaryVersion: string | null;
  occurredAt: string;
  userId: string;
  userName: string | null;
}

export interface EntryInput {
  entryKey?: string | null;
  code: string;
  label: string;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface CreateDictionaryInput {
  code: string;
  name: string;
  description?: string | null;
  parentModuleId?: string | null;
  moduleId?: string | null;
}

export interface PermissionSubModule {
  id: string;
  name: string;
}

export interface PermissionModule {
  id: string;
  name: string;
  subModules: PermissionSubModule[];
}

export type ImportProviderType = 'http-json' | 'sql-server';

export type ImportPublishMode = 'AUTO_PUBLISH' | 'LEAVE_DRAFT';

export interface ImportPreviewRow {
  code: string;
  label: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  parentCode: string | null;
  attributesJson: string | null;
}

export interface ImportPreviewResult {
  rows: ImportPreviewRow[];
  rowCount: number;
  error: string | null;
}

export interface PreviewImportSourceInput {
  providerType: ImportProviderType;
  configurationJson: string;
  mappingJson: string;
  parentModuleId: string | null;
  maxRows?: number;
}

export interface ConfigureImportSourceInput {
  dictionaryId: string;
  providerType: ImportProviderType;
  configurationJson: string;
  mappingJson: string;
  cronExpression: string;
  publishMode: ImportPublishMode;
  isEnabled: boolean;
}
