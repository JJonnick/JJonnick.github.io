import {
    CHARACTER_PAGE_SIZE,
    type CharacterListView,
    getCharacterListView,
    getFilteredListUrl,
    isCharacterListPath,
} from "../services/character-list.ts";
import { eventElement } from "./event-element.ts";
import { focusPageStart } from "./page-focus.ts";

/** History entry state written by the ClientRouter (and mirrored here). */
interface RouterHistoryState {
    index?: number;
    scrollX?: number;
    scrollY?: number;
}

/** The parts of the ClientRouter's `astro:before-preparation` event used here. */
interface RouterPreparationEvent extends Event {
    to: URL;
    navigationType: "push" | "replace" | "traverse";
    loader: () => Promise<void>;
    newDocument: Document;
}

/** The parts of the ClientRouter's `astro:before-swap` event used here. */
interface RouterSwapEvent extends Event {
    to: URL;
    viewTransition?: { finished: Promise<void> };
    swap: () => void;
}

interface CharacterFilterHistory {
    readonly state: unknown;
    pushState(data: unknown, unused: string, url?: string | URL | null): void;
    replaceState(data: unknown, unused: string, url?: string | URL | null): void;
}

interface CharacterFilterWindow extends EventTarget {
    location: { href: string };
    history: CharacterFilterHistory;
    scrollTo(options: ScrollToOptions): void;
    setTimeout(handler: () => void, timeout?: number): unknown;
}

type FilterKey = "element" | "rarity" | "trait";

const FILTER_ATTRIBUTE: Record<FilterKey, string> = {
    element: "data-filter-element",
    rarity: "data-filter-rarity",
    trait: "data-filter-trait",
};

const FILTER_KEYS = Object.keys(FILTER_ATTRIBUTE) as FilterKey[];

function setActive(element: HTMLElement, isActive: boolean) {
    element.classList.toggle("ui-control-active", isActive);
    element.classList.toggle("ui-control-idle", !isActive);
}

function setLink(
    document: Document,
    linkSelector: string,
    disabledSelector: string,
    { href, isDisabled }: { href: string; isDisabled: boolean },
) {
    const link = document.querySelector<HTMLAnchorElement>(linkSelector);
    const disabled = document.querySelector<HTMLElement>(disabledSelector);
    if (link) {
        link.hidden = isDisabled;
        link.href = href;
    }
    if (disabled) disabled.hidden = !isDisabled;
}

function applyPagination(document: Document, { pagination }: CharacterListView<unknown>) {
    const nav = document.querySelector<HTMLElement>("[data-pagination-nav]");
    if (nav) nav.hidden = pagination.isHidden;

    setLink(document, "[data-page-prev-link]", "[data-page-prev-disabled]", pagination.prev);
    setLink(document, "[data-page-next-link]", "[data-page-next-disabled]", pagination.next);

    const links = new Map(pagination.links.map((link) => [link.page, link]));
    document.querySelectorAll<HTMLAnchorElement>("[data-page-number]").forEach((anchor) => {
        const link = links.get(Number(anchor.dataset.pageNumber ?? "0"));
        anchor.hidden = !link?.isVisible;
        anchor.toggleAttribute("aria-hidden", anchor.hidden);
        setActive(anchor, Boolean(link?.isCurrent));
        if (link?.isCurrent) anchor.setAttribute("aria-current", "page");
        else anchor.removeAttribute("aria-current");
        if (link) anchor.href = link.href;
    });

    const startEllipsis = document.querySelector<HTMLElement>("[data-page-start-ellipsis]");
    const endEllipsis = document.querySelector<HTMLElement>("[data-page-end-ellipsis]");
    if (startEllipsis) startEllipsis.hidden = !pagination.showStartEllipsis;
    if (endEllipsis) endEllipsis.hidden = !pagination.showEndEllipsis;
}

/** Same canonical URL the build writes for `pathname` (directory format, trailing slash). */
function syncCanonicalUrl(document: Document, pathname: string) {
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) return;
    const href = new URL(pathname.endsWith("/") ? pathname : `${pathname}/`, canonical.href).href;
    canonical.setAttribute("href", href);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", href);
}

/** Mirrors the ClientRouter's route announcement for screen readers. */
function announceRoute(document: Document, window: CharacterFilterWindow) {
    let announcer = document.querySelector<HTMLElement>(".astro-route-announcer");
    if (!announcer) {
        announcer = document.createElement("div");
        announcer.setAttribute("aria-live", "assertive");
        announcer.setAttribute("aria-atomic", "true");
        announcer.className = "astro-route-announcer";
        document.body.append(announcer);
    }
    announcer.textContent = "";
    const target = announcer;
    window.setTimeout(() => {
        target.textContent = document.title;
    }, 60);
}

function isPlainLeftClick(event: MouseEvent): boolean {
    return (
        !event.defaultPrevented &&
        event.button === 0 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey
    );
}

export function initCharacterFilters(
    document: Document,
    window: CharacterFilterWindow,
): () => void {
    const grid = document.getElementById("character-grid");
    const noResults = document.getElementById("no-results");
    const filtersBar = document.getElementById("character-filters");
    if (!grid || !filtersBar) return () => undefined;

    const basePath = filtersBar.dataset.basePath ?? "/";
    const pageSize = Number(filtersBar.dataset.pageSize) || CHARACTER_PAGE_SIZE;
    const cards = Array.from(grid.querySelectorAll<HTMLElement>("[data-filter-card]"), (card) => ({
        card,
        element: card.dataset.element,
        rarity: card.dataset.rarity,
        trait: card.dataset.trait,
        name: card.dataset.name,
    }));
    const searchInput = filtersBar.querySelector<HTMLInputElement>("[data-filter-search]");
    const clearButton = filtersBar.querySelector<HTMLElement>("[data-filter-clear]");
    const searchHint = filtersBar.querySelector<HTMLElement>("[data-search-hint]");
    const cleanupCallbacks: Array<() => void> = [];

    const render = () => {
        const view = getCharacterListView(cards, new URL(window.location.href), {
            basePath,
            pageSize,
        });

        if (view.canonicalUrl) window.history.replaceState({}, "", view.canonicalUrl);

        const visibleCards = new Set(view.items.map(({ card }) => card));
        for (const { card } of cards) card.hidden = !visibleCards.has(card);
        if (noResults) noResults.hidden = !view.isEmpty;

        for (const key of FILTER_KEYS) {
            const attribute = FILTER_ATTRIBUTE[key];
            filtersBar.querySelectorAll<HTMLElement>(`[${attribute}]`).forEach((button) => {
                const isActive = button.getAttribute(attribute) === view.filters[key];
                setActive(button, isActive);
                button.setAttribute("aria-pressed", String(isActive));
            });
        }

        if (searchInput && searchInput.value.trim() !== view.filters.query) {
            searchInput.value = view.filters.query;
        }
        const hasQuery = view.filters.query !== "";
        if (clearButton) clearButton.hidden = !hasQuery;
        if (searchHint) searchHint.hidden = hasQuery;

        applyPagination(document, view);
        return view;
    };

    let view = render();

    for (const key of FILTER_KEYS) {
        const attribute = FILTER_ATTRIBUTE[key];
        filtersBar.querySelectorAll<HTMLElement>(`[${attribute}]`).forEach((button) => {
            const onClick = () => {
                const filters = { ...view.filters, [key]: button.getAttribute(attribute) ?? "all" };
                const url = new URL(window.location.href);
                window.history.pushState({}, "", getFilteredListUrl(url, basePath, filters));
                view = render();
            };
            button.addEventListener("click", onClick);
            cleanupCallbacks.push(() => button.removeEventListener("click", onClick));
        });
    }

    if (searchInput) {
        // Typing replaces the entry instead of pushing one per keystroke.
        const onInput = () => {
            const url = new URL(window.location.href);
            const next = getFilteredListUrl(url, basePath, {
                ...view.filters,
                query: searchInput.value,
            });
            window.history.replaceState({}, "", next);
            view = render();
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && searchInput.value !== "") {
                event.preventDefault();
                searchInput.value = "";
                onInput();
            } else if (event.key === "Escape") {
                searchInput.blur();
            } else if (event.key === "ArrowDown") {
                const firstCard = grid.querySelector<HTMLElement>(
                    "[data-filter-card]:not([hidden]) a[href]",
                );
                if (firstCard) {
                    event.preventDefault();
                    firstCard.focus();
                }
            }
        };
        const onClear = () => {
            searchInput.value = "";
            onInput();
            searchInput.focus();
        };
        searchInput.addEventListener("input", onInput);
        searchInput.addEventListener("keydown", onKeyDown);
        clearButton?.addEventListener("click", onClear);
        cleanupCallbacks.push(() => {
            searchInput.removeEventListener("input", onInput);
            searchInput.removeEventListener("keydown", onKeyDown);
            clearButton?.removeEventListener("click", onClear);
        });
    }

    const onPopState = () => {
        view = render();
    };
    window.addEventListener("popstate", onPopState);
    cleanupCallbacks.push(() => window.removeEventListener("popstate", onPopState));

    // Every page route already holds every card, so changing page only re-renders this document
    // instead of letting the ClientRouter fetch, parse and swap in another copy of it. History
    // entries keep the router's state shape.
    const root = document.documentElement;
    const paginationNav = document.querySelector<HTMLElement>("[data-pagination-nav]");
    if (paginationNav) {
        const onPageClick = (event: MouseEvent) => {
            if (!isPlainLeftClick(event)) return;
            const link = eventElement(event)?.closest<HTMLAnchorElement>("a[href]");
            if (!link || !paginationNav.contains(link)) return;
            const current = new URL(window.location.href);
            const target = new URL(link.href, current);
            if (target.origin !== current.origin || target.hash || link.target) return;
            event.preventDefault();

            const showPage = () => {
                if (target.href !== current.href) {
                    const state = window.history.state as RouterHistoryState | null;
                    window.history.pushState(
                        { index: (state?.index ?? 0) + 1, scrollX: 0, scrollY: 0 },
                        "",
                        target.pathname + target.search,
                    );
                }
                view = render();
                syncCanonicalUrl(document, target.pathname);
                window.scrollTo({ left: 0, top: 0, behavior: "instant" });
                focusPageStart(document);
            };

            if (typeof document.startViewTransition === "function") {
                // Same direction attribute the router sets, so its transition CSS applies unchanged.
                // `data-page-swap` drops the per-card names (see global.css): they never pair here.
                root.setAttribute("data-astro-transition", "forward");
                root.setAttribute("data-page-swap", "");
                document.startViewTransition(showPage).finished.finally(() => {
                    root.removeAttribute("data-astro-transition");
                    root.removeAttribute("data-page-swap");
                });
            } else {
                showPage();
            }
            announceRoute(document, window);
        };
        paginationNav.addEventListener("click", onPageClick);
        cleanupCallbacks.push(() => paginationNav.removeEventListener("click", onPageClick));
    }

    // Back/forward to another page of this list: `onPopState` above has already rendered it, so
    // the router gets this document instead of fetching the page, and its swap only re-renders and
    // updates the head. The router still restores scroll, moves focus and announces the route.
    const pageCount = Math.max(1, Math.ceil(cards.length / pageSize));
    let inPlaceTarget: string | undefined;
    const onBeforePreparation = (event: Event) => {
        const preparation = event as RouterPreparationEvent;
        const { to, navigationType } = preparation;
        inPlaceTarget = undefined;
        if (navigationType !== "traverse") return;
        if (to.origin !== new URL(window.location.href).origin) return;
        if (!isCharacterListPath(to.pathname, basePath, pageCount)) return;
        inPlaceTarget = to.href;
        preparation.loader = async () => {
            preparation.newDocument = document;
        };
        root.setAttribute("data-page-swap", "");
    };
    const onBeforeSwap = (event: Event) => {
        const swap = event as RouterSwapEvent;
        if (swap.to.href !== inPlaceTarget) return;
        swap.swap = () => {
            view = render();
            syncCanonicalUrl(document, swap.to.pathname);
            // A real swap replaces <body>, dropping the router's earlier route announcers.
            for (const announcer of document.querySelectorAll(".astro-route-announcer")) {
                announcer.remove();
            }
        };
        const done = () => root.removeAttribute("data-page-swap");
        if (swap.viewTransition) swap.viewTransition.finished.then(done, done);
        else done();
    };
    document.addEventListener("astro:before-preparation", onBeforePreparation);
    document.addEventListener("astro:before-swap", onBeforeSwap);
    cleanupCallbacks.push(() => {
        document.removeEventListener("astro:before-preparation", onBeforePreparation);
        document.removeEventListener("astro:before-swap", onBeforeSwap);
    });

    return () => {
        for (const cleanup of cleanupCallbacks) cleanup();
    };
}
