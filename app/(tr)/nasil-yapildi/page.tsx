import About from "@/components/About";
import { meta } from "@/lib/meta";

export const metadata = meta("tr", "/nasil-yapildi", "/en/how-it-was-made", "Dipses nasıl yapıldı", "Verisi, testi, sonuçları ve gerçek hatalarıyla Dipses.");
export default function Page() { return <About lang="tr" />; }
