/** Callback ref that focuses an element once without scrolling its (clipped) ancestors. */
export function focusOnMount(element: HTMLElement | null): void {
  element?.focus({ preventScroll: true });
}
