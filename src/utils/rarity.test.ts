import assert from "node:assert/strict";
import test from "node:test";
import { rarityRingClass } from "./rarity.ts";

test("5 and 4 star characters get their own ring, anything else the neutral one", () => {
    assert.match(rarityRingClass(5), /amber/);
    assert.match(rarityRingClass(4), /violet/);
    assert.match(rarityRingClass(3), /slate/);
    assert.match(rarityRingClass(undefined), /slate/);
});
