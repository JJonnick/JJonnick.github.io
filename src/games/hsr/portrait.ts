const STAR_RAIL_RES = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/character";

/**
 * Square 256px portrait of a character from the community StarRailRes repository: sharper than the
 * 160×188 icon in the dataset, which stays as the fallback for characters it doesn't have yet.
 */
export function toPortraitSrc({ id }: { id: number | string }): string {
    return `${STAR_RAIL_RES}/${id}.png`;
}
