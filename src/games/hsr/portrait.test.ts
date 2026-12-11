import assert from "node:assert/strict";
import test from "node:test";
import { toPortraitSrc } from "./portrait.ts";

test("points at the StarRailRes portrait of the character", () => {
    assert.equal(
        toPortraitSrc({ id: 1407 }),
        "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/character/1407.png",
    );
});
