import type { ReactNode } from 'react';
import { themeToStyle, type ThemeOverrides } from '../theme/theme';
import '../theme/tokens.css';
import '../theme/components.css';

/** Kontener z klasą .dict-root – zakres tokenów motywu, nie wpływa na style hosta. */
export function ThemeRoot({ theme, children }: { theme?: ThemeOverrides; children: ReactNode }) {
  return (
    <div className="dict-root" style={themeToStyle(theme)} data-testid="dict-root">
      {children}
    </div>
  );
}
