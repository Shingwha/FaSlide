export const ISSUE = {
  name: "MERIDIAN",
  tagline: "The Travel & Design Quarterly",
  number: "12",
  season: "Winter 2026",
  price: "£9 · €11 · $14",
  url: "meridian-journal.com",
  totalPages: 14,
} as const;

export const passengersByYear = {
  years: ["2015", "2016", "2017", "2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026"],
  values: [1.9, 1.8, 1.7, 1.6, 1.5, 0.7, 0.9, 1.2, 1.5, 1.9, 2.2, 2.5],
} as const;

export const routesByYear = {
  years: ["2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026"],
  opened: [2, 0, 2, 3, 4, 5, 5, 5],
  inService: [12, 11, 13, 16, 20, 25, 30, 35],
} as const;

/** Ascending so the busiest route sits at the top of the bar chart. */
export const busyRoutes = [
  { route: "Berlin – Paris", operator: "Borealis Rail", passengers: 132 },
  { route: "Munich – Milan", operator: "Lumen Sleepers", passengers: 148 },
  { route: "Amsterdam – Copenhagen", operator: "Nocturne", passengers: 164 },
  { route: "Prague – Budapest", operator: "Vagone Notte", passengers: 197 },
  { route: "Zurich – Rome", operator: "Lumen Sleepers", passengers: 218 },
  { route: "Stockholm – Berlin", operator: "Midnight Mainline", passengers: 241 },
  { route: "Paris – Nice", operator: "Borealis Rail", passengers: 286 },
  { route: "Vienna – Venice", operator: "Nocturne", passengers: 312 },
] as const;

export const survey = [
  { label: "Climate concerns", share: 38, token: "oxblood" },
  { label: "A night saved on hotels", share: 27, token: "midnightSoft" },
  { label: "The romance of it", share: 21, token: "gold" },
  { label: "Cost vs. flying", share: 14, token: "sage" },
] as const;

/** Ordered largest bubble first so smaller bubbles draw on top of larger ones. */
export const bubbleRoutes = [
  { route: "Vienna – Venice", distanceKm: 610, co2SavedKg: 42, passengersK: 312, token: "oxblood" },
  { route: "Paris – Nice", distanceKm: 1360, co2SavedKg: 97, passengersK: 286, token: "oxbloodDeep" },
  { route: "Stockholm – Berlin", distanceKm: 1500, co2SavedKg: 107, passengersK: 241, token: "midnightSoft" },
  { route: "Zurich – Rome", distanceKm: 1060, co2SavedKg: 75, passengersK: 218, token: "gold" },
  { route: "Prague – Budapest", distanceKm: 525, co2SavedKg: 34, passengersK: 197, token: "sky" },
  { route: "Amsterdam – Copenhagen", distanceKm: 1200, co2SavedKg: 85, passengersK: 164, token: "clay" },
  { route: "Munich – Milan", distanceKm: 780, co2SavedKg: 55, passengersK: 148, token: "sage" },
  { route: "Berlin – Paris", distanceKm: 940, co2SavedKg: 66, passengersK: 132, token: "muted" },
] as const;

export const sparkYears = ["2021", "2022", "2023", "2024", "2025", "2026"] as const;
export const under35Share = [31, 34, 38, 41, 43, 46] as const;

export const timetable = [
  { route: "Vienna – Venice", operator: "Nocturne", departs: "21:25", arrives: "08:10", journey: "10h 45m", berths: "420", from: "€89" },
  { route: "Paris – Nice", operator: "Borealis Rail", departs: "20:52", arrives: "09:05", journey: "12h 13m", berths: "510", from: "€119" },
  { route: "Stockholm – Berlin", operator: "Midnight Mainline", departs: "17:40", arrives: "09:30", journey: "15h 50m", berths: "380", from: "€109" },
  { route: "Zurich – Rome", operator: "Lumen Sleepers", departs: "19:15", arrives: "10:40", journey: "15h 25m", berths: "460", from: "€99" },
  { route: "Prague – Budapest", operator: "Vagone Notte", departs: "22:10", arrives: "06:55", journey: "8h 45m", berths: "300", from: "€69" },
  { route: "Amsterdam – Copenhagen", operator: "Nocturne", departs: "18:30", arrives: "07:45", journey: "13h 15m", berths: "350", from: "€109" },
] as const;

export const contents = [
  { page: "03", title: "Editor's Letter", desc: "Why the sleeper car still keeps its promise" },
  { page: "04", title: "Cover Story", desc: "The Night Train Renaissance" },
  { page: "05", title: "The Big Idea", desc: "A continent rediscovers the long way home" },
  { page: "06", title: "Fig. 01 — The Revival", desc: "Twelve years that brought the sleeper back" },
  { page: "07", title: "Fig. 02 — The Corridors", desc: "Where the sleepers run" },
  { page: "08", title: "Fig. 03 — The Traveller", desc: "Four reasons to sleep on a train" },
  { page: "09", title: "Fig. 04 — The Green Case", desc: "The longer the journey, the bigger the saving" },
  { page: "10", title: "Fig. 05 — The Build-Out", desc: "From a handful of lines to a network again" },
  { page: "11", title: "The Shortlist", desc: "Three berths to book before spring" },
  { page: "12", title: "The Timetable", desc: "Six sleepers worth the detour" },
  { page: "13", title: "Back Page", desc: "Nocturne: depart at dusk, arrive at dawn" },
  { page: "14", title: "The Data Desk", desc: "About these figures" },
] as const;

export const contributors = [
  { initials: "EM", name: "Elise Marchetti", role: "Editor-in-Chief — Milan", bio: "Has edited Meridian since its first issue and still takes the night train to Milan every December." },
  { initials: "JL", name: "Jonas Lindqvist", role: "Contributing Editor — Stockholm", bio: "Writes on rail, cities and the politics of speed. Rode fourteen sleepers for this issue." },
  { initials: "AK", name: "Amara Koné", role: "Data Editor — London", bio: "Built the Meridian Data Desk. Believes every chart should be readable from the back of a carriage." },
] as const;

export const shortlist = [
  {
    number: "01",
    route: "Vienna – Venice",
    meta: "NOCTURNE · 10H 45M · FROM €89",
    variant: "dawn" as const,
    copy: "Board after dinner and wake as the lagoon appears. The 21:25 from Vienna is the classic for a reason: old carriages, a proper dining car, and arrival before the city has finished its first espresso.",
    berth: "Car 7, lower berth 12",
  },
  {
    number: "02",
    route: "Stockholm – Berlin",
    meta: "MIDNIGHT MAINLINE · 15H 50M · FROM €109",
    variant: "night" as const,
    copy: "The long dark. Sixteen hours across Sweden and the Baltic ferry, with a compartment to yourself and a sunrise over the German plain. Book in car 3 and ask for the upper bunk.",
    berth: "Car 3, upper berth 22",
  },
  {
    number: "03",
    route: "Paris – Nice",
    meta: "BOREALIS RAIL · 12H 13M · FROM €119",
    variant: "riviera" as const,
    copy: "The Riviera run. Leave Paris at 20:52 and step onto the Promenade des Anglais in time for breakfast. The most romantic way to trade winter for palm trees.",
    berth: "Car 9, lower berth 4",
  },
] as const;

export const paletteSwatches = [
  { name: "WHITE", hex: "#FFFFFF" },
  { name: "INK", hex: "#16171B" },
  { name: "OXBLOOD", hex: "#8C2B1E" },
  { name: "GOLD", hex: "#B4863C" },
  { name: "MIDNIGHT", hex: "#0D1A2C" },
  { name: "SAGE", hex: "#5A6B57" },
] as const;
