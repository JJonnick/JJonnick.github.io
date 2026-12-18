import assert from "node:assert/strict";
import test from "node:test";
import { toCharacterDetail } from "./detail.ts";
import { toPathLabel } from "./i18n.ts";

const character = {
    id: 1005,
    icon: "kafka.png",
    name: "Kafka",
    rarity: 5,
    element: "Lightning",
    level: 80,
    rank: 2,
    path: 5,
    equip: { name: "Patience Is All You Need", icon: "lc.png", level: 80, rank: 1, rarity: 5 },
    memosprite: undefined,
};

test("localises element, path and numbers", () => {
    const detail = toCharacterDetail(character);

    assert.equal(detail.element, "Rayo");
    assert.equal(detail.path, "Nihilidad");
    assert.equal(toCharacterDetail({ ...character, level: 1234 }).levelText, "1234");
});

test("describes the equipped light cone", () => {
    const { lightCone } = toCharacterDetail(character);

    assert.deepEqual(lightCone, {
        isEquipped: true,
        name: "Patience Is All You Need",
        icon: "lc.png",
        rarity: 5,
        levelText: "80",
        rankText: "S1",
    });
});

test("falls back when optional data is missing", () => {
    const detail = toCharacterDetail({
        id: 1,
        icon: "",
        name: " ",
        element: "void",
        path: 42,
        equip: undefined,
        memosprite: undefined,
    });

    assert.equal(detail.name, "Personaje desconocido");
    assert.equal(detail.fallbackIcon, "/fallbacks/icon.svg");
    assert.equal(detail.element, "Void");
    assert.equal(detail.path, "Vía 42");
    assert.equal(detail.rarity, 1);
    assert.equal(detail.lightCone.isEquipped, false);
    assert.equal(detail.lightCone.name, "Sin cono de luz");
    assert.equal(detail.lightCone.rankText, "-");
    assert.equal(detail.memosprite, undefined);
});

test("keeps memosprite data with fallbacks", () => {
    const detail = toCharacterDetail({ ...character, memosprite: { icon: "m.png" } });

    assert.deepEqual(detail.memosprite, { name: "Memosprite", icon: "m.png" });
});

test("labels paths from numbers or text, and leaves a missing one empty", () => {
    assert.equal(toPathLabel(5), "Nihilidad");
    assert.equal(toPathLabel(9), "Exultación");
    assert.equal(toPathLabel(99), "Vía 99");
    assert.equal(toPathLabel(" Armonía "), "Armonía");
    assert.equal(toPathLabel(undefined), undefined);
    assert.equal(toPathLabel("  "), undefined);
});
