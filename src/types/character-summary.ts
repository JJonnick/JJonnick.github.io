export interface CharacterSummary {
    id: number | string;
    icon: string;
    name: string;
    element?: string;
    rarity?: number;
    /** Weapon type (Genshin) or path (HSR), as shown to users. */
    trait?: string;
}
