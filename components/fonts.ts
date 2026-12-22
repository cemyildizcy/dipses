import { Sofia_Sans, Sofia_Sans_Condensed } from "next/font/google";
export const text = Sofia_Sans({ subsets: ["latin", "latin-ext"], variable: "--text", display: "swap" });
export const wide = Sofia_Sans_Condensed({ subsets: ["latin", "latin-ext"], weight: "variable", variable: "--head", display: "swap" });
export const fonts = `${text.variable} ${wide.variable}`;
