import type { Viewport } from "next";
import type { ReactNode } from "react";
import { fonts } from "@/components/fonts";
import "../globals.css";

export const viewport: Viewport = { themeColor: "#2A2019" };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={fonts}><body>{children}</body></html>;
}
