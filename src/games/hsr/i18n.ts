import type { HsrElement } from "@/games/hsr";

export type HsrLabels = {
    unknownPath: string;
    unknownElement: string;
    unknownCharacter: string;
    noLightCone: string;
    memospriteFallback: string;
    pathPrefix: string;
    level: string;
    eidolon: string;
    path: string;
    lightCone: string;
    equippedLightCone: string;
    memosprite: string;
    notAvailableShort: string;
    avatarSuffix: string;
    iconSuffix: string;
    lightConeRarity: (n: number) => string;
};

export const HSR_LABELS: HsrLabels = {
    unknownPath: "Desconocida",
    unknownElement: "Desconocido",
    unknownCharacter: "Personaje desconocido",
    noLightCone: "Sin cono de luz",
    memospriteFallback: "Memosprite",
    pathPrefix: "Vía",
    level: "Nivel",
    eidolon: "Eidolón",
    path: "Vía",
    lightCone: "Cono de luz",
    equippedLightCone: "Cono equipado",
    memosprite: "Memosprite",
    notAvailableShort: "-",
    avatarSuffix: "avatar",
    iconSuffix: "icono",
    lightConeRarity: (n: number) => `Rareza del cono: ${n} ${n === 1 ? "estrella" : "estrellas"}`,
};

export const HSR_PATH_LABELS: Record<number, string> = {
    1: "Destrucción",
    2: "Cacería",
    3: "Erudición",
    4: "Armonía",
    5: "Nihilidad",
    6: "Preservación",
    7: "Abundancia",
    8: "Reminiscencia",
    9: "Exultación",
};

/** Path as shown to users, or undefined when the dataset has none. */
export function toPathLabel(path: string | number | undefined): string | undefined {
    if (typeof path === "number")
        return HSR_PATH_LABELS[path] ?? `${HSR_LABELS.pathPrefix} ${path}`;
    return path?.trim() || undefined;
}

export const HSR_ELEMENT_LABELS: Record<HsrElement, string> = {
    fire: "Fuego",
    ice: "Hielo",
    imaginary: "Imaginario",
    lightning: "Rayo",
    physical: "Físico",
    quantum: "Cuántico",
    wind: "Viento",
};
