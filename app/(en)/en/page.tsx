import Home from "@/components/Home";
import { meta } from "@/lib/meta";

export const metadata = meta("en", "/", "/en");
export default function Page() { return <Home lang="en" />; }
