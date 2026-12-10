import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { createGraphQLClient } from './graphqlClient';
import { createDictionaryApi, type DictionaryApi } from './dictionaryApi';

const ApiContext = createContext<DictionaryApi | null>(null);

export interface ApiProviderProps {
  apiBaseUrl: string;
  getAccessToken: () => Promise<string | null | undefined>;
  children: ReactNode;
}

export function ApiProvider({ apiBaseUrl, getAccessToken, children }: ApiProviderProps) {
  const api = useMemo(
    () => createDictionaryApi(createGraphQLClient({ apiBaseUrl, getAccessToken })),
    [apiBaseUrl, getAccessToken],
  );
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export function useDictionaryApi(): DictionaryApi {
  const api = useContext(ApiContext);
  if (!api) {
    throw new Error('useDictionaryApi musi być użyty wewnątrz <ApiProvider>.');
  }
  return api;
}
