import raw from "../data/plates.json";

export interface StudyConfig {
  title: string;
  subtitle: string;
  issue: string;
  meta: string[];
  colophon: string;
}

export interface PaletteEntry {
  name: string;
  hex: string;
}

export interface Plate {
  id: string;
  title: string;
  index: string;
  caption: string;
  ground: "white" | "ice" | "mintTint" | "lilacTint" | "blushTint";
}

export const config = raw.config as StudyConfig;
export const palette = raw.palette as PaletteEntry[];
export const plates = raw.plates as Plate[];
