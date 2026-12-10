import { describe, expect, it, vi } from 'vitest';
import { createDictionaryApi, hasRight } from './dictionaryApi';

describe('hasRight', () => {
  it('checks the rights list returned by API (owner gets all rights there)', () => {
    expect(hasRight(['PUBLISH', 'EDIT_ENTRIES'], 'PUBLISH')).toBe(true);
    expect(hasRight(['EDIT_ENTRIES'], 'EDIT_ENTRIES')).toBe(true);
    expect(hasRight(['EDIT_ENTRIES'], 'PUBLISH')).toBe(false);
    expect(hasRight(undefined, 'PUBLISH')).toBe(false);
  });
});

describe('createDictionaryApi', () => {
  it('passes nulls for optional filters and fields', async () => {
    const gql = vi.fn().mockResolvedValue({ dictionaries: [], upsertEntry: 'k', createDictionary: { id: 'id', generatedApiToken: null }, dictionaryHistory: null });
    const api = createDictionaryApi(gql);

    await api.list();
    expect(gql.mock.calls[0][1]).toEqual({ search: null, parentModuleId: null, moduleId: null });

    await api.upsertEntry('d1', { code: 'A', label: 'A', sortOrder: 1, isActive: true });
    expect(gql.mock.calls[1][1].input).toMatchObject({ dictionaryId: 'd1', entryKey: null, description: null, parentEntryKey: null });

    await expect(api.create({ code: 'C', name: 'N', parentModuleId: 'app' })).resolves.toEqual({ id: 'id', generatedApiToken: null });
    expect(gql.mock.calls[2][1].input).toMatchObject({ code: 'C', parentModuleId: 'app', moduleId: null });

    await expect(api.history('d1')).resolves.toEqual([]);
  });
});
