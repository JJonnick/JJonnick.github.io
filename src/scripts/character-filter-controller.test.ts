import assert from "node:assert/strict";
import test from "node:test";
import {
    type Document,
    type HTMLButtonElement,
    type HTMLElement,
    type HTMLInputElement,
    Window,
} from "happy-dom";
import { initCharacterFilters } from "./character-filter-controller.ts";

// Filtering and pagination rules are covered by src/services/character-list.test.ts.
// This smoke test only checks the DOM wiring: clicks, history and popstate.

function visibleCards(document: Document): string[] {
    return Array.from(document.querySelectorAll<HTMLElement>("[data-filter-card]"))
        .filter((card) => !card.hidden)
        .map((card) => card.textContent?.trim() ?? "");
}

function isPressed(document: Document, selector: string): boolean {
    return document.querySelector(selector)?.getAttribute("aria-pressed") === "true";
}

test("syncs cards, buttons and pagination with the URL", () => {
    const window = new Window({ url: "https://example.test/characters/2" });
    const document = window.document;
    document.body.innerHTML = `
        <div id="character-filters" data-base-path="/characters" data-page-size="2">
            <button type="button" data-filter-element="all">Todos</button>
            <button type="button" data-filter-element="fire">Fuego</button>
            <button type="button" data-filter-element="ice">Hielo</button>
            <button type="button" data-filter-rarity="all">Todas</button>
            <button type="button" data-filter-rarity="4">4</button>
            <button type="button" data-filter-rarity="5">5</button>
        </div>
        <div id="character-grid">
            <article data-filter-card data-element="fire" data-rarity="5">A</article>
            <article data-filter-card data-element="fire" data-rarity="4">B</article>
            <article data-filter-card data-element="ice" data-rarity="4">C</article>
        </div>
        <p id="no-results" hidden>No hay resultados</p>
        <nav data-pagination-nav>
            <a data-page-number="1"></a>
            <a data-page-number="2"></a>
        </nav>
    `;

    initCharacterFilters(
        document as unknown as globalThis.Document,
        window as unknown as Parameters<typeof initCharacterFilters>[1],
    );
    const nav = document.querySelector<HTMLElement>("[data-pagination-nav]");

    assert.deepEqual(visibleCards(document), ["C"]);
    assert.equal(nav?.hidden, false);

    document.querySelector<HTMLButtonElement>('[data-filter-element="fire"]')?.click();

    assert.equal(window.location.pathname, "/characters");
    assert.equal(window.location.search, "?element=fire");
    assert.deepEqual(visibleCards(document), ["A", "B"]);
    assert.ok(isPressed(document, '[data-filter-element="fire"]'));
    assert.equal(nav?.hidden, true);

    window.history.pushState({}, "", "/characters?element=ice&rarity=4");
    window.dispatchEvent(new window.PopStateEvent("popstate"));

    assert.deepEqual(visibleCards(document), ["C"]);
    assert.ok(isPressed(document, '[data-filter-element="ice"]'));
    assert.ok(isPressed(document, '[data-filter-rarity="4"]'));
    assert.ok(!isPressed(document, '[data-filter-element="fire"]'));
});

test("typing in the search box filters cards and replaces the history entry", () => {
    const window = new Window({ url: "https://example.test/characters" });
    const document = window.document;
    document.body.innerHTML = `
        <div id="character-filters" data-base-path="/characters" data-page-size="24">
            <input type="search" data-filter-search />
        </div>
        <div id="character-grid">
            <article data-filter-card data-name="Ayaka">A</article>
            <article data-filter-card data-name="Bennett">B</article>
        </div>
        <p id="no-results" hidden>No hay resultados</p>
    `;
    initCharacterFilters(
        document as unknown as globalThis.Document,
        window as unknown as Parameters<typeof initCharacterFilters>[1],
    );
    const input = document.querySelector<HTMLInputElement>("[data-filter-search]");
    if (!input) throw new Error("Search fixture is missing");

    input.value = "benn";
    input.dispatchEvent(new window.Event("input"));

    assert.equal(window.location.search, "?q=benn");
    assert.deepEqual(visibleCards(document), ["B"]);

    window.history.pushState({}, "", "/characters");
    window.dispatchEvent(new window.Event("popstate"));

    assert.equal(input.value, "");
    assert.deepEqual(visibleCards(document), ["A", "B"]);
});

test("ArrowDown in the search box focuses the first visible card", () => {
    const window = new Window({ url: "https://example.test/characters?q=benn" });
    const document = window.document;
    document.body.innerHTML = `
        <div id="character-filters" data-base-path="/characters" data-page-size="24">
            <input type="search" data-filter-search />
        </div>
        <div id="character-grid">
            <div data-filter-card data-name="Ayaka"><a id="a" href="/a">A</a></div>
            <div data-filter-card data-name="Bennett"><a id="b" href="/b">B</a></div>
        </div>
    `;
    initCharacterFilters(
        document as unknown as globalThis.Document,
        window as unknown as Parameters<typeof initCharacterFilters>[1],
    );
    const input = document.querySelector<HTMLInputElement>("[data-filter-search]");

    input?.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));

    assert.equal(document.activeElement?.id, "b");
});

test("the clear button resets the search and the hint swaps with it", () => {
    const window = new Window({ url: "https://example.test/characters?q=aya" });
    const document = window.document;
    document.body.innerHTML = `
        <div id="character-filters" data-base-path="/characters" data-page-size="24">
            <input type="search" data-filter-search value="aya" />
            <span data-search-hint>Ctrl K</span>
            <button type="button" data-filter-clear hidden>x</button>
        </div>
        <div id="character-grid">
            <article data-filter-card data-name="Ayaka">A</article>
            <article data-filter-card data-name="Bennett">B</article>
        </div>
    `;
    initCharacterFilters(
        document as unknown as globalThis.Document,
        window as unknown as Parameters<typeof initCharacterFilters>[1],
    );
    const clear = document.querySelector<HTMLButtonElement>("[data-filter-clear]");
    const hint = document.querySelector<HTMLElement>("[data-search-hint]");

    assert.equal(clear?.hidden, false);
    assert.equal(hint?.hidden, true);
    assert.deepEqual(visibleCards(document), ["A"]);

    clear?.click();

    assert.equal(window.location.search, "");
    assert.equal(clear?.hidden, true);
    assert.equal(hint?.hidden, false);
    assert.deepEqual(visibleCards(document), ["A", "B"]);
    assert.equal(document.activeElement, document.querySelector("[data-filter-search]"));
});

test("a pagination link changes page in place, with router-compatible history and head", () => {
    const window = new Window({ url: "https://example.test/characters?rarity=4" });
    const document = window.document;
    document.head.innerHTML = `
        <link rel="canonical" href="https://site.test/characters/" />
        <meta property="og:url" content="https://site.test/characters/" />
    `;
    document.body.innerHTML = `
        <main id="main-content"><h1>Lista</h1>
        <div id="character-filters" data-base-path="/characters" data-page-size="1">
            <button type="button" data-filter-rarity="all">Todas</button>
            <button type="button" data-filter-rarity="4">4</button>
        </div>
        <div id="character-grid">
            <article data-filter-card data-rarity="4">A</article>
            <article data-filter-card data-rarity="5">B</article>
            <article data-filter-card data-rarity="4">C</article>
        </div>
        <nav data-pagination-nav>
            <a data-page-number="1" href="/characters?rarity=4">1</a>
            <a data-page-number="2" href="/characters/2?rarity=4">2</a>
        </nav></main>
    `;
    window.history.replaceState({ index: 3, scrollX: 0, scrollY: 0 }, "");
    initCharacterFilters(
        document as unknown as globalThis.Document,
        window as unknown as Parameters<typeof initCharacterFilters>[1],
    );
    assert.deepEqual(visibleCards(document), ["A"]);

    const click = new window.MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    document.querySelector('[data-page-number="2"]')?.dispatchEvent(click);

    assert.equal(click.defaultPrevented, true);
    assert.equal(window.location.pathname, "/characters/2");
    assert.equal(window.location.search, "?rarity=4");
    assert.deepEqual(window.history.state, { index: 4, scrollX: 0, scrollY: 0 });
    assert.deepEqual(visibleCards(document), ["C"]);
    assert.equal(
        document.querySelector('[data-page-number="2"]')?.getAttribute("aria-current"),
        "page",
    );
    assert.equal(
        document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
        "https://site.test/characters/2/",
    );
    assert.equal(
        document.querySelector('meta[property="og:url"]')?.getAttribute("content"),
        "https://site.test/characters/2/",
    );
    assert.equal(document.activeElement, document.querySelector("h1"));
});

test("modified clicks on pagination links are left to the browser", () => {
    const window = new Window({ url: "https://example.test/characters" });
    const document = window.document;
    document.body.innerHTML = `
        <div id="character-filters" data-base-path="/characters" data-page-size="1"></div>
        <div id="character-grid">
            <article data-filter-card>A</article>
            <article data-filter-card>B</article>
        </div>
        <nav data-pagination-nav><a data-page-number="2" href="/characters/2">2</a></nav>
    `;
    initCharacterFilters(
        document as unknown as globalThis.Document,
        window as unknown as Parameters<typeof initCharacterFilters>[1],
    );

    const click = new window.MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        ctrlKey: true,
    });
    document.querySelector('[data-page-number="2"]')?.dispatchEvent(click);

    assert.equal(click.defaultPrevented, false);
    assert.deepEqual(visibleCards(document), ["A"]);
});

function pagedList(url: string) {
    const window = new Window({ url });
    const document = window.document;
    const canonical = `https://site.test${new URL(url).pathname.replace(/\/?$/, "/")}`;
    document.head.innerHTML = `
        <link rel="canonical" href="${canonical}" />
        <meta property="og:url" content="${canonical}" />
    `;
    document.body.innerHTML = `
        <main id="main-content"><h1>Lista</h1>
        <div id="character-filters" data-base-path="/characters" data-page-size="1"></div>
        <div id="character-grid">
            <article data-filter-card>A</article>
            <article data-filter-card>B</article>
        </div>
        <nav data-pagination-nav>
            <a data-page-number="1" href="/characters">1</a>
            <a data-page-number="2" href="/characters/2">2</a>
        </nav></main>
    `;
    initCharacterFilters(
        document as unknown as globalThis.Document,
        window as unknown as Parameters<typeof initCharacterFilters>[1],
    );
    return { window, document };
}

/** Dispatches the ClientRouter's preparation and swap events the way it does on back/forward. */
function routerTraverse(window: Window, to: string) {
    const document = window.document;
    const defaultLoader = async () => undefined;
    const defaultSwap = () => undefined;
    const preparation = Object.assign(new window.Event("astro:before-preparation"), {
        to: new URL(to),
        navigationType: "traverse",
        loader: defaultLoader,
        newDocument: undefined as unknown,
    });
    document.dispatchEvent(preparation);
    const swap = Object.assign(new window.Event("astro:before-swap"), {
        to: new URL(to),
        swap: defaultSwap,
    });
    document.dispatchEvent(swap);
    return {
        preparation,
        swap,
        usedDefaultLoader: preparation.loader === defaultLoader,
        usedDefaultSwap: swap.swap === defaultSwap,
    };
}

test("back/forward between pages of the list reuses this document instead of fetching", async () => {
    const { window, document } = pagedList("https://example.test/characters/2");
    window.history.replaceState({ index: 1, scrollX: 0, scrollY: 0 }, "", "/characters");
    window.dispatchEvent(
        new window.PopStateEvent("popstate", { state: { index: 1, scrollX: 0, scrollY: 0 } }),
    );
    const traverse = routerTraverse(window, "https://example.test/characters");

    assert.equal(traverse.usedDefaultLoader, false);
    await traverse.preparation.loader();
    assert.equal(traverse.preparation.newDocument, document);
    assert.equal(traverse.usedDefaultSwap, false);
    traverse.swap.swap();
    assert.deepEqual(visibleCards(document), ["A"]);
    assert.equal(document.querySelector("[data-pagination-nav] [aria-current]")?.textContent, "1");
    assert.equal(
        document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
        "https://site.test/characters/",
    );
});

test("back/forward to another route, such as a Character detail, is left to the router", () => {
    const { window } = pagedList("https://example.test/characters/2");
    window.history.replaceState({ index: 1, scrollX: 0, scrollY: 0 }, "", "/characters/10000060");
    const traverse = routerTraverse(window, "https://example.test/characters/10000060");

    assert.equal(traverse.usedDefaultLoader, true);
    assert.equal(traverse.usedDefaultSwap, true);
});

test("trait buttons filter the cards and are pressed from the URL", () => {
    const window = new Window({ url: "https://example.test/characters" });
    const document = window.document;
    document.body.innerHTML = `
        <div id="character-filters" data-base-path="/characters" data-page-size="24">
            <button type="button" data-filter-trait="all">Todas</button>
            <button type="button" data-filter-trait="espada">Espada</button>
            <button type="button" data-filter-trait="arco">Arco</button>
        </div>
        <div id="character-grid">
            <article data-filter-card data-trait="espada">A</article>
            <article data-filter-card data-trait="arco">B</article>
            <article data-filter-card data-trait="espada">C</article>
        </div>
        <p id="no-results" hidden>No hay resultados</p>
    `;

    initCharacterFilters(
        document as unknown as globalThis.Document,
        window as unknown as Parameters<typeof initCharacterFilters>[1],
    );
    document.querySelector<HTMLButtonElement>('[data-filter-trait="espada"]')?.click();

    assert.equal(window.location.search, "?trait=espada");
    assert.deepEqual(visibleCards(document), ["A", "C"]);
    assert.ok(isPressed(document, '[data-filter-trait="espada"]'));

    document.querySelector<HTMLButtonElement>('[data-filter-trait="all"]')?.click();

    assert.equal(window.location.search, "");
    assert.deepEqual(visibleCards(document), ["A", "B", "C"]);
});
