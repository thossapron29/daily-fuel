export type Appearance = 'system' | 'light' | 'dark';
export const appearanceKey = 'dailyfuel:appearance';
export const headerColors = { light: '#FFF0BC', dark: '#263551' };

export function readAppearance(): Appearance {
  try {
    const mode = localStorage.getItem(appearanceKey);
    if (mode === 'light' || mode === 'dark') return mode;
  } catch { /* A private browser can deny storage. */ }
  return 'system';
}

// Run before the first paint, including on direct links to the diary or ChatGPT setup.
export const initialAppearance = `(function(){
  var mode;
  try { mode=localStorage.getItem('${appearanceKey}'); } catch {}
  var dark=mode==='dark'||(mode!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme=dark?'dark':'light';
  var meta=document.querySelector('meta[name="theme-color"]');
  if(meta) meta.content=dark?'${headerColors.dark}':'${headerColors.light}';
})();`;
