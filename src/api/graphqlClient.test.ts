import { describe, expect, it, vi } from 'vitest';
import { createGraphQLClient, GraphQLRequestError } from './graphqlClient';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('createGraphQLClient', () => {
  it('sends query, variables and bearer token', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ data: { ok: true } }));
    const gql = createGraphQLClient({ apiBaseUrl: 'https://api/', getAccessToken: async () => 'tkn', fetchImpl });

    await expect(gql('{ ok }', { a: 1 })).resolves.toEqual({ ok: true });

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api/graphql');
    expect(init.headers.Authorization).toBe('Bearer tkn');
    expect(JSON.parse(init.body)).toEqual({ query: '{ ok }', variables: { a: 1 } });
  });

  it('omits authorization header without token', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ data: {} }));
    const gql = createGraphQLClient({ apiBaseUrl: 'https://api', getAccessToken: async () => null, fetchImpl });
    await gql('{ x }');
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('maps GraphQL errors with code', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ errors: [{ message: 'Brak uprawnień', extensions: { code: 'forbidden' } }] }));
    const gql = createGraphQLClient({ apiBaseUrl: 'https://api', getAccessToken: async () => 't', fetchImpl });
    const error = await gql('{ x }').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GraphQLRequestError);
    expect((error as GraphQLRequestError).code).toBe('forbidden');
    expect((error as GraphQLRequestError).message).toBe('Brak uprawnień');
  });

  it('handles 401 and server errors without data', async () => {
    const unauthorized = createGraphQLClient({ apiBaseUrl: 'https://api', getAccessToken: async () => 't', fetchImpl: vi.fn().mockResolvedValue(new Response(null, { status: 401 })) });
    await expect(unauthorized('{ x }')).rejects.toMatchObject({ code: 'unauthorized' });

    const failing = createGraphQLClient({ apiBaseUrl: 'https://api', getAccessToken: async () => 't', fetchImpl: vi.fn().mockResolvedValue(jsonResponse({}, 500)) });
    await expect(failing('{ x }')).rejects.toThrow('Błąd serwera (500).');
  });
});
