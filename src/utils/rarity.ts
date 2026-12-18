/** Ring colour around a portrait: rarity is shown by colour, not by repeating stars. */
export function rarityRingClass(rarity: number | undefined): string {
    if (rarity === 5) return "ring-amber-600 dark:ring-amber-400";
    if (rarity === 4) return "ring-violet-600 dark:ring-violet-400";
    return "ring-slate-300 dark:ring-slate-700";
}
