import About from "@/components/About";
import { meta } from "@/lib/meta";

export const metadata = meta("en", "/nasil-yapildi", "/en/how-it-was-made", "How Dipses was made", "Dipses: its data, its test, its results and its real failures.");
export default function Page() { return <About lang="en" />; }
