export interface WebViewport {
  height: number;
  width: number;
  top: number;
  left: number;
  scale: number;
}
export interface KeyboardMeasurement {
  viewport: WebViewport;
  layoutHeight: number;
  baselineHeight: number;
  editing: boolean;
  wasVisible: boolean;
  touch: boolean;
}
// Browser toolbar changes are much smaller than a software keyboard. Keep the
// baseline while it closes, since focus can leave the input before the animation ends.
export function isWebKeyboardVisible(measurement: KeyboardMeasurement) {
  const { viewport, layoutHeight, baselineHeight, editing, wasVisible, touch } = measurement;
  if (!touch || Math.abs(viewport.scale - 1) > 0.01) return false;
  return (editing || wasVisible) && Math.max(layoutHeight, baselineHeight) - viewport.height > 120;
}
export function isTextEntry(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement)) return false;
  return (
    element.isContentEditable ||
    element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLInputElement &&
      ![
        'button',
        'submit',
        'reset',
        'checkbox',
        'radio',
        'range',
        'color',
        'file',
        'hidden',
      ].includes(element.type))
  );
}
export function revealFocusedField(viewport: WebViewport) {
  const field = document.activeElement;
  if (!isTextEntry(field) || Math.abs(viewport.scale - 1) > 0.01) return;
  // Scroll only real scrolling ancestors. scrollIntoView can also move the page
  // underneath fixed navigation or a modal, especially in Safari.
  for (let parent = field.parentElement; parent; parent = parent.parentElement) {
    if (
      !/(auto|scroll)/.test(getComputedStyle(parent).overflowY) ||
      parent.scrollHeight <= parent.clientHeight
    )
      continue;
    const bounds = parent.getBoundingClientRect();
    const rect = field.getBoundingClientRect();
    const top = Math.max(viewport.top, bounds.top) + 16;
    const bottom = Math.min(viewport.top + viewport.height, bounds.bottom) - 16;
    if (bottom <= top) continue;
    if (rect.bottom > bottom + 1) parent.scrollTop += rect.bottom - bottom;
    else if (rect.top < top - 1) parent.scrollTop -= top - rect.top;
  }
}
