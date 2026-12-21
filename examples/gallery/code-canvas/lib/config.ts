import type { ColorValue } from "@faslide/sdk";
import raw from "../data/config.json";

export interface Config {
  title: string;
  subtitle: string;
  seed: number;
  palette: string[];
  meta: string[];
}

export const config = raw as Config;
export const palette = config.palette as ColorValue[];
