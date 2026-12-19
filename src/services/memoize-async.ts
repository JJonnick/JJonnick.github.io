/**
 * Caches an async function by key for the life of the process, so concurrent and repeated
 * calls (the same icon rendered on every paginated list page) share one lookup.
 * Rejections are cached too: the same input would fail the same way.
 *
 * The store hangs off `globalThis` under `name` because the Astro build bundles this module
 * once per page, so a module-level `Map` would never be shared between pages.
 */
export function memoizeAsync<T>(
    name: string,
    fn: (key: string) => Promise<T>,
): (key: string) => Promise<T> {
    const slot = Symbol.for(`memoize-async:${name}`);
    const store = globalThis as unknown as Record<symbol, Map<string, Promise<T>> | undefined>;
    const cache = store[slot] ?? new Map<string, Promise<T>>();
    store[slot] = cache;
    return (key) => {
        let hit = cache.get(key);
        if (!hit) {
            hit = fn(key);
            cache.set(key, hit);
        }
        return hit;
    };
}
