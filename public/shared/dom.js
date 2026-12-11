// Rendering helper built on KeshavSoft's json-to-tag.
// We describe UI as plain JSON ({ tagName, textContent, classList, attributes,
// children }) and json-to-tag turns it into real DOM nodes. Because text goes
// in through textContent, patient names can never inject HTML.
import { buildSpecElement } from "@keshavsoft/json-to-tag";

export const mount = (target, spec) => {
    const container = typeof target === "string" ? document.getElementById(target) : target;
    const built = buildSpecElement({ spec });
    container.replaceChildren(...[].concat(built).filter(Boolean));
};

// Small spec shortcut: el("td", "text", ["class"], { attr: 1 }, [children])
export const el = (tagName, textContent, classList, attributes, children) => ({
    tagName,
    ...(textContent !== undefined && textContent !== null ? { textContent: String(textContent) } : {}),
    ...(classList ? { classList } : {}),
    ...(attributes ? { attributes } : {}),
    ...(children ? { children } : {})
});

export const formatTime = (iso) =>
    iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

export const badge = (status) => el("span", status, ["badge", `badge-${status.toLowerCase()}`]);
