/** Rebrickable's historic and sub-theme labels mapped to the concise collector-facing name. */
const THEME_ALIASES: Record<string, string> = {
  cuusoo: 'Ideas',
  'lego ideas': 'Ideas',
  'lego ideas and cuusoo': 'Ideas',
  'ultimate collector series': 'Star Wars',
};

export function normaliseTheme(theme: string): string {
  const clean = theme.trim();
  return THEME_ALIASES[clean.toLowerCase()] ?? clean;
}
