export interface GraphQLErrorItem {
  message: string;
  extensions?: { code?: string; type?: string };
}

export class GraphQLRequestError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'GraphQLRequestError';
    this.code = code;
  }
}

export interface GraphQLClientOptions {
  apiBaseUrl: string;
  /** Funkcja zwracająca aktualny access token (OIDC). W MFE dostarcza ją aplikacja-host. */
  getAccessToken: () => Promise<string | null | undefined>;
  fetchImpl?: typeof fetch;
}

export type GraphQLClient = <T>(query: string, variables?: Record<string, unknown>) => Promise<T>;

/** Lekki klient GraphQL oparty o fetch – bez zależności, żeby MFE był mały. */
export function createGraphQLClient({ apiBaseUrl, getAccessToken, fetchImpl }: GraphQLClientOptions): GraphQLClient {
  const url = `${apiBaseUrl.replace(/\/$/, '')}/graphql`;

  return async <T>(query: string, variables?: Record<string, unknown>): Promise<T> => {
    const token = await getAccessToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await (fetchImpl ?? fetch)(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables }),
    });

    if (response.status === 401) {
      throw new GraphQLRequestError('Sesja wygasła – zaloguj się ponownie.', 'unauthorized');
    }

    const body = (await response.json()) as { data?: T; errors?: GraphQLErrorItem[] };
    if (body.errors?.length) {
      const [first] = body.errors;
      throw new GraphQLRequestError(first.message, first.extensions?.code);
    }

    if (!response.ok || body.data === undefined) {
      throw new GraphQLRequestError(`Błąd serwera (${response.status}).`);
    }

    return body.data;
  };
}
