/**
 * `event.target` when it is an Element, otherwise null: events dispatched on `document` or
 * `window` have no `closest()`. Duck-typed so it also works with another realm's DOM (tests).
 */
export function eventElement(event: Event): Element | null {
    const target = event.target as { closest?: unknown } | null;
    return typeof target?.closest === "function" ? (target as Element) : null;
}
