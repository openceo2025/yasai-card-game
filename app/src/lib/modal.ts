import { useLayoutEffect, useRef, type RefObject } from "react";

const openDialogs: HTMLElement[] = [];
const tabSelector = "button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex], [contenteditable=true]";
const canTab = (node: HTMLElement) => node.tabIndex >= 0 && node.getClientRects().length > 0 && getComputedStyle(node).visibility === "visible";

/** Sheets are stacked over the field. Only the innermost sheet/dialog should receive Escape or Tab. */
export function useModal(
  ref: RefObject<HTMLElement | null>,
  onClose: () => void,
  { initial, restore }: { initial?: string; restore?: string } = {},
): void {
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const target = initial ? node.querySelector<HTMLElement>(initial) : null;
    const tabStops = () => [...node.querySelectorAll<HTMLElement>(tabSelector)].filter(canTab);
    const top = () => openDialogs.at(-1) === node;

    openDialogs.push(node);
    if (target && canTab(target)) target.focus();
    else node.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (!top() || event.defaultPrevented || event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!event.repeat) close.current();
      } else if (event.key === "Tab") {
        const items = tabStops();
        const current = document.activeElement;
        if (!items.length || !items.includes(current as HTMLElement) || (event.shiftKey ? current === items[0] : current === items.at(-1))) {
          event.preventDefault();
          (event.shiftKey ? items.at(-1) : items[0])?.focus();
        }
      }
    };
    const onFocus = (event: FocusEvent) => {
      if (top() && event.target instanceof Node && !node.contains(event.target)) {
        (tabStops()[0] ?? node).focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocus);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocus);
      const wasTop = top();
      openDialogs.splice(openDialogs.lastIndexOf(node), 1);
      if (!wasTop) return;
      // Wait for React to mount a replacement panel (e.g. returning from settings to the pause menu).
      queueMicrotask(() => {
        const next = openDialogs.at(-1);
        if (next?.contains(document.activeElement)) return;
        const fallback = restore ? document.querySelector<HTMLElement>(restore) : null;
        const returnTo = opener?.isConnected && opener !== document.body ? opener : fallback;
        if (returnTo?.isConnected && (!next || next.contains(returnTo))) returnTo.focus({ preventScroll: true });
        else if (next) next.focus({ preventScroll: true });
      });
    };
  }, [ref, initial, restore]);
}
