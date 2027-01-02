import type { HexColor } from "@faslide/sdk";
import raw from "../data/planets.json";

export interface Planet {
  id: string;
  name: string;
  zh: string;
  diameterKm: number;
  rotationHours: number;
  orbitalDays: number;
  distanceMillionKm: number;
  meanTempC: number;
  moons: number;
  ring: boolean;
  color: HexColor;
}

export const planets = raw as Planet[];

export const innerPlanets = planets.slice(0, 4);
export const outerPlanets = planets.slice(4);

export function orbitalYears(days: number): number {
  return days / 365.2;
}

export function rotationDays(hours: number): number {
  return Math.abs(hours) / 24;
}

export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
}

export const sourceShort = "Source: NASA NSSDCA · Planetary Fact Sheet (Metric)";
export const sourceUrl = "https://nssdc.gsfc.nasa.gov/planetary/factsheet/";
