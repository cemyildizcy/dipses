// The fixed list. The server fetches these and nothing else.
export const STATIONS = [
  { code: "SVRH", tr: "Sivrihisar", en: "Sivrihisar", placeTr: "Sivrihisar, Eskişehir", placeEn: "Sivrihisar, Eskişehir" },
  { code: "ISK", tr: "İstanbul", en: "Istanbul", placeTr: "Kandilli, İstanbul", placeEn: "Kandilli, Istanbul" },
  { code: "BODT", tr: "Bodrum", en: "Bodrum", placeTr: "Bodrum, Muğla", placeEn: "Bodrum, Muğla" },
  { code: "KMRS", tr: "Kahramanmaraş", en: "Kahramanmaraş", placeTr: "Kahramanmaraş", placeEn: "Kahramanmaraş" },
  { code: "VANB", tr: "Van", en: "Van", placeTr: "Van", placeEn: "Van" },
] as const;
export type StationCode = (typeof STATIONS)[number]["code"];
export const isStation = (c: string): c is StationCode => STATIONS.some((s) => s.code === c);
