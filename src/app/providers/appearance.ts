export const appearanceKey = 'studio-appearance';
export const appearances = ['light', 'dark', 'system'] as const;
export type Appearance = (typeof appearances)[number];

export function currentAppearance(): Appearance {
  const appearance = document.documentElement.dataset.appearance;
  return appearance === 'dark' || appearance === 'system'
    ? appearance
    : 'light';
}

function syncBrowserColor() {
  const { backgroundColor } = getComputedStyle(document.documentElement);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', backgroundColor);
}

export function startAppearance() {
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const syncSystemAppearance = () => {
    document.documentElement.toggleAttribute(
      'data-system-dark',
      scheme.matches,
    );
    syncBrowserColor();
  };

  syncSystemAppearance();
  scheme.addEventListener('change', syncSystemAppearance);
}

export function setAppearance(appearance: Appearance) {
  document.documentElement.dataset.appearance = appearance;
  syncBrowserColor();
  try {
    localStorage.setItem(appearanceKey, appearance);
  } catch {
    // The current page still works when the browser denies storage.
  }
}
