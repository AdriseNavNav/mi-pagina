"use client";

import { useEffect } from "react";

/** Lleva la luz de las piedras (.piedra) a donde está el cursor. Sin JavaScript se encienden desde una esquina. */
export default function LuzDelCursor() {
  useEffect(() => {
    const mover = (e: PointerEvent) => {
      const piedra = (e.target as Element).closest?.<HTMLElement>(".piedra");
      if (!piedra || e.pointerType === "touch") return;
      const { left, top } = piedra.getBoundingClientRect();
      piedra.style.setProperty("--x", `${e.clientX - left}px`);
      piedra.style.setProperty("--y", `${e.clientY - top}px`);
    };
    document.addEventListener("pointermove", mover, { passive: true });
    return () => document.removeEventListener("pointermove", mover);
  }, []);
  return null;
}
