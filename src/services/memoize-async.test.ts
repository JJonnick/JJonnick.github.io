import assert from "node:assert/strict";
import { test } from "node:test";
import { memoizeAsync } from "./memoize-async.ts";

test("calls the function once per key, including concurrent calls", async () => {
    const calls: string[] = [];
    const fn = memoizeAsync("test-ok", async (key) => {
        calls.push(key);
        return key.toUpperCase();
    });

    const results = await Promise.all([fn("a"), fn("a"), fn("b")]);

    assert.deepEqual(results, ["A", "A", "B"]);
    assert.deepEqual(calls, ["a", "b"]);
    assert.equal(await fn("a"), "A");
    assert.equal(calls.length, 2);
});

test("a rejection is shared by every caller of that key", async () => {
    let calls = 0;
    const fn = memoizeAsync("test-reject", async () => {
        calls++;
        throw new Error("boom");
    });

    await assert.rejects(fn("x"), /boom/);
    await assert.rejects(fn("x"), /boom/);
    assert.equal(calls, 1);
});
