// Read-only page code shared by the installed wrapper and the native 1.2.3
// driver. Window.evaluate accepts a code string; Locator.evaluate accepts a
// function. Keep the name JSON-encoded instead of interpolating executable text.
export function boardObservation(name) {
  if (typeof name !== 'string' || name.length === 0) throw new TypeError('A record name is required.');
  return `(() => {
    const name = ${JSON.stringify(name)};
    const box = element => {
      const r = element.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height };
    };
    return { path: location.pathname,
      cards: Array.from(document.querySelectorAll('[data-rfd-draggable-id]')).filter(e => e.textContent?.includes(name)).map(e => ({
        id: e.getAttribute('data-rfd-draggable-id'), stage: e.closest('[role="region"]')?.getAttribute('aria-label'),
        rect: box(e), position: e.style.position, transform: e.style.transform,
      })),
      regions: Array.from(document.querySelectorAll('[role="region"]')).map(e => ({
        name: e.getAttribute('aria-label'), id: e.getAttribute('data-rfd-droppable-id'), rect: box(e),
      })),
      announcements: Array.from(document.querySelectorAll('[aria-live]')).map(e => e.textContent).filter(Boolean),
    };
  })()`;
}
