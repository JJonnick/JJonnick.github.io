export const GENSHIN_WEAPON_TYPE_LABELS: Record<number, string> = {
    1: "Espada",
    10: "Catalizador",
    11: "Mandoble",
    12: "Arco",
    13: "Lanza",
};

/** Weapon type as shown to users, or undefined when the type is not known. */
export function toWeaponLabel(type: number): string | undefined {
    return GENSHIN_WEAPON_TYPE_LABELS[type];
}
