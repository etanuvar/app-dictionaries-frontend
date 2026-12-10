import { ApiProvider } from '../api/ApiContext';
import type { DictionarySummary } from '../api/types';
import { DictionaryList } from '../components/DictionaryList';
import { ThemeRoot } from '../components/ThemeRoot';
import type { ThemeOverrides } from '../theme/theme';

export interface DictionaryListMfeProps {
  apiBaseUrl: string;
  getAccessToken: () => Promise<string | null | undefined>;
  parentModuleId?: string;
  moduleId?: string;
  onSelect?: (dictionary: DictionarySummary) => void;
  theme?: ThemeOverrides;
}

/** Moduł `dictionaries/DictionaryList` – sama lista słowników do osadzenia w hoście. */
export default function DictionaryListMfe({ apiBaseUrl, getAccessToken, theme, ...rest }: DictionaryListMfeProps) {
  return (
    <ThemeRoot theme={theme}>
      <ApiProvider apiBaseUrl={apiBaseUrl} getAccessToken={getAccessToken}>
        <DictionaryList {...rest} />
      </ApiProvider>
    </ThemeRoot>
  );
}
