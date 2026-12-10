import type { CSSProperties } from 'react';

/** Nadpisania tokenów motywu przekazywane przez aplikację-hosta (klucz = nazwa tokenu bez prefiksu `--dict-`). */
export type ThemeOverrides = Partial<Record<
  | 'color-primary'
  | 'color-primary-hover'
  | 'color-primary-contrast'
  | 'color-secondary'
  | 'color-accent'
  | 'color-bg'
  | 'color-surface'
  | 'color-border'
  | 'color-text'
  | 'color-text-muted'
  | 'color-danger'
  | 'font-family'
  | 'radius-sm'
  | 'radius-md',
  string
>>;

export function themeToStyle(theme?: ThemeOverrides): CSSProperties {
  const style: Record<string, string> = {};
  for (const [key, value] of Object.entries(theme ?? {})) {
    if (value) {
      style[`--dict-${key}`] = value;
    }
  }
  return style as CSSProperties;
}
