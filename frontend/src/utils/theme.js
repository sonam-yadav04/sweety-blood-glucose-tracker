const THEME_STORAGE_KEY = 'theme';
export const THEME_CHANGE_EVENT = 'sweety-theme-change';

export function getInitialTheme() {
  const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  if (savedTheme === 'light' || savedTheme === 'dark') {
    return savedTheme;
  }

  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }

  return 'light';
}

export function applyTheme(theme) {
  const nextTheme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', nextTheme);
  localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  window.dispatchEvent(
    new CustomEvent(THEME_CHANGE_EVENT, { detail: nextTheme })
  );
  return nextTheme;
}

export function initTheme() {
  const initial = getInitialTheme();
  document.documentElement.setAttribute('data-theme', initial);
  return initial;
}
