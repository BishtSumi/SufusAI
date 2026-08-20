import type { WidgetConfig } from "./config.js";
import { FONT, Z_INDEX, applyStyles } from "./styles.js";

const MARK =
  '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' +
  '<path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M3.6 12h6.2c3.2 0 3.2-5.4 6.4-5.4M9.8 12c3.2 0 3.2 5.4 6.4 5.4"/>' +
  '<circle cx="18.8" cy="6.6" r="2.4" fill="currentColor"/>' +
  '<circle cx="18.8" cy="17.4" r="2.4" fill="currentColor"/></svg>';

const CLOSE =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' +
  '<path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>';

/**
 * The launcher lives in the host page rather than inside the frame. An iframe
 * cannot paint outside its own box, so a framed launcher would need a
 * full-viewport transparent frame swallowing the host page's clicks.
 */
export function createLauncher(config: WidgetConfig, onToggle: () => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", config.label);
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-haspopup", "dialog");
  button.innerHTML = MARK;

  applyStyles(button, {
    position: "fixed",
    bottom: "20px",
    [config.side]: "20px",
    zIndex: String(Z_INDEX),
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "56px",
    height: "56px",
    padding: "0",
    border: "none",
    borderRadius: "999px",
    background: `linear-gradient(135deg, ${config.brandHi ?? "#fb923c"}, ${config.brand ?? "#f97316"})`,
    color: "#fff",
    cursor: "pointer",
    boxShadow: "0 8px 28px -6px rgba(0,0,0,.45)",
    font: FONT,
    transition: "transform .18s ease, box-shadow .18s ease",
  } as Partial<CSSStyleDeclaration>);

  button.addEventListener("mouseenter", () => {
    button.style.transform = "translateY(-2px)";
  });
  button.addEventListener("mouseleave", () => {
    button.style.transform = "translateY(0)";
  });
  button.addEventListener("click", onToggle);

  return {
    element: button,
    setOpen(open: boolean) {
      button.setAttribute("aria-expanded", String(open));
      button.innerHTML = open ? CLOSE : MARK;
    },
  };
}
