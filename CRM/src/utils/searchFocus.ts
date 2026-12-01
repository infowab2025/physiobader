const HIGHLIGHT_COLOR = 'rgba(249, 115, 22, 0.35)';

/**
 * Met en évidence visuellement un élément de liste/table identifié par
 * `data-search-id` et le fait défiler dans le viewport.
 * Plusieurs tentatives sont effectuées pour couvrir les rendus asynchrones.
 */
export const focusSearchTarget = (id?: string, attempts = 12): void => {
  if (!id) return;
  let remaining = attempts;
  const highlight = () => {
    const element = document.querySelector<HTMLElement>(`[data-search-id="${id}"]`);
    if (!element) {
      if (remaining-- > 0) window.setTimeout(highlight, 120);
      return;
    }
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const previousBoxShadow = element.style.boxShadow;
    const previousRadius = element.style.borderRadius;
    element.style.boxShadow = `0 0 0 3px ${HIGHLIGHT_COLOR}`;
    if (!element.style.borderRadius) element.style.borderRadius = '0.5rem';
    window.setTimeout(() => {
      element.style.boxShadow = previousBoxShadow;
      element.style.borderRadius = previousRadius;
    }, 2200);
  };
  window.requestAnimationFrame(highlight);
};
