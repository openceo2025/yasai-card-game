import { useEffect, type RefObject } from "react";

/**
 * Touch browsers may not set CSS :active until a tap is released. Show the button travelling
 * during contact, but leave click, scrolling and cancellation to the browser.
 */
export function useMenuPress(frame: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = frame.current;
    if (!root) return;
    let pressed: { button: HTMLElement; pointer: number; x: number; y: number } | undefined;
    const release = () => {
      pressed?.button.removeAttribute("data-depressed");
      pressed = undefined;
    };
    const begin = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
      release();
      const button = event.target.closest<HTMLElement>(".menu-control");
      if (!button || button.matches(":disabled")) return;
      pressed = { button, pointer: event.pointerId, x: event.clientX, y: event.clientY };
      button.dataset.depressed = "true";
    };
    const move = (event: PointerEvent) => {
      if (pressed?.pointer === event.pointerId && Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 9) release();
    };
    const finish = (event: PointerEvent) => {
      if (pressed?.pointer === event.pointerId) release();
    };
    root.addEventListener("pointerdown", begin);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("blur", release);
    return () => {
      root.removeEventListener("pointerdown", begin);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("blur", release);
      release();
    };
  }, [frame]);
}
