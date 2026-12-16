import { useEffect } from "react";

import { playUiSound } from "@/lib/ui-sound";

const INTERACTIVE_SELECTOR = [
  "button",
  "a[href]",
  "summary",
  '[role="button"]',
  '[role="tab"]',
  '[role="switch"]',
].join(", ");

function getInteractiveElement(target: EventTarget | null): Element | null {
  if (!(target instanceof Element)) return null;

  const element = target.closest(INTERACTIVE_SELECTOR);
  if (!element) return null;
  if (element.closest("[data-no-ui-sound]")) return null;
  if (element.hasAttribute("disabled") || element.getAttribute("aria-disabled") === "true") {
    return null;
  }
  return element;
}

/** Sayfadaki tüm buton/bağlantı etkileşimlerine hafif bir ses efekti ekler. */
export function useUiSound(): void {
  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      // Sağ tık ve orta tık gibi birincil olmayan tıklamalarda ses çıkartma.
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (getInteractiveElement(event.target)) playUiSound();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (event.repeat) return;
      if (getInteractiveElement(event.target)) playUiSound();
    };

    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("keydown", handleKeyDown, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);
}
