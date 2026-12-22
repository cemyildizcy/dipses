import type { ReactNode } from "react";
import Chart from "./Chart";
import Failure from "./Failure";
import Frame from "./Frame";
import { num, percent, type Lang } from "@/lib/format";
import { A, B, FOUND, GROUPS, METHODS, QUIET, RECORDINGS } from "@/lib/results";

const NAME = { dipses: "Dipses", phasenet_instance: "PhaseNet, instance", phasenet_original: "PhaseNet, original", phasenet_stead: "PhaseNet, stead", stalta: "STA/LTA" };
const Part = ({ title, children, full }: { title: string; children: ReactNode; full?: boolean }) => <section className="part"><h2>{title}</h2><div className={full ? "full" : undefined}>{children}</div></section>;

function Results({ lang }: { lang: Lang }) {
  const f = (v: number, d = 3) => num(v, lang, d), tr = lang === "tr", range = (c: number[]) => `${f(c[0])}${tr ? " ile " : " to "}${f(c[1])}`;
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label={tr ? "Sonuç tablosu" : "Table of results"}>
      <table className="results">
        <caption>{tr ? "P dalgası için F1 puanı ve %95 aralığı. Son sütun: deprem olmayan kayıtta saat başına yanlış P." : "F1 score for P waves with its 95% interval. Last column: false P marks per hour in recordings without an earthquake."}</caption>
        <thead><tr><th scope="col">{tr ? "Yöntem" : "Method"}</th><th scope="col">{tr ? "A, gözden geçirilmiş" : "A, reviewed"}</th><th scope="col">{tr ? "B, günlük" : "B, everyday"}</th><th scope="col">{tr ? "Bulunan (A, B)" : "Found (A, B)"}</th><th scope="col">{tr ? "Yanlış / saat" : "False / hour"}</th></tr></thead>
        <tbody>{METHODS.map((m) => { const a = A.methods[m].P, b = B.methods[m].P; return (
          <tr key={m} className={m === "dipses" ? "ours" : undefined}><th scope="row">{NAME[m]}</th><td>{f(a.f1)}<small>{range(a.ci95)}</small></td><td>{f(b.f1)}<small>{range(b.ci95)}</small></td><td>{percent(a.recall, lang)}, {percent(b.recall, lang)}</td><td>{f(QUIET[m].P_per_hour, 2)}</td></tr>); })}</tbody>
      </table>
    </div>
  );
}

export default function About({ lang }: { lang: Lang }) {
  const n = (v: number) => num(v, lang, 0), f = (v: number) => num(v, lang, 3), d = (p: typeof A | typeof B, k: "stalta" | "phasenet_instance") => p.dipses_minus[k];
  const gap = (p: typeof A | typeof B, k: "stalta" | "phasenet_instance") => { const g = d(p, k); return lang === "tr" ? `${f(g.f1)} (${f(g.ci95[0])} ile ${f(g.ci95[1])})` : `${f(g.f1)} (${f(g.ci95[0])} to ${f(g.ci95[1])})`; };
  const share = (k: "off_by_up_to_2s" | "elsewhere" | "silent") => n(FOUND.a[k] + FOUND.b[k]);
  if (lang === "tr") return (
    <Frame lang={lang} page="about"><div>
      <h1>Küçük bir ağ, bir dizüstü bilgisayar, {n(RECORDINGS)} kayıtlık sınav.</h1>
      <p className="lead">Depremde yere önce P dalgası varır. Onun geldiği anı doğru bulmak, depremin yerini hesaplamanın ilk adımıdır. Küçük depremlerde bu an gürültünün içinde kaybolur. Dipses, o anı arayan bir öğrenci projesi.</p></div>
      <Part title="Neyle öğrendi">
        <p>Yalnızca İtalya kayıtlarıyla: INSTANCE veri kümesinden 12.500 deprem, 206.448 kayıt. Eşikler, eğitimde hiç görülmeyen başka 450 İtalyan depremiyle seçildi. Bölme kayda göre değil depreme göre yapıldı; bir deprem iki tarafa birden düşmedi.</p>
        <p>Türkiye kayıtları eğitimde de ayarda da kullanılmadı. Kandilli’nin katkı verdiği CREW kümesini de bu yüzden ve açık bir lisansını bulamadığımız için dışarıda bıraktık.</p>
      </Part>
      <Part title="Nasıl çalışıyor">
        <p>Üç yönlü yer hareketini 30,72 saniyelik pencerelerle okuyor ve saniyede 100 kez üç olasılık veriyor: P, S, gürültü. 564.547 parametresi var; eğitimi dizüstü ekran kartında 34 dakika sürdü.</p>
        <p>Sayfadaki sonuçlar önceden hazırlanmadı. 2,3 MB’lık model tarayıcına iner ve kaydı senin cihazında okur. Tarayıcıdaki hesabı, eğitildiği programın sonucuyla sekiz gerçek kayıtta karşılaştırıyoruz: aynı işaretler, olasılıklarda en çok binde bir fark.</p>
      </Part>
      <Part title="Nasıl sınandı" full>
        <ul>
          <li>Kurallar ve ayarlar önce yazıldı, sonra Türkiye testi tek sefer çalıştırıldı. Program ikinci kez çalışmayı reddediyor.</li>
          <li>A bölümü: ISC’nin gözden geçirdiği {n(A.earthquakes)} depremden {n(A.event_windows)} kayıt. B bölümü: 30 rastgele günden {n(B.earthquakes)} deprem, {n(B.event_windows)} kayıt. Doğru cevap, Kandilli uzmanlarının bildirdiği varış zamanı.</li>
          <li>Doğru sayılmak için uzmanın işaretine yarım saniyeden yakın olmak gerekiyor.</li>
          <li>Yanlış alarmlar, katalogda deprem olmayan {num(QUIET.hours, lang)} saatlik kayıtta sayıldı.</li>
        </ul>
        <Results lang={lang} />
        <p>Klasik yöntemle farkımız A’da {gap(A, "stalta")}, B’de {gap(B, "stalta")}: açıkça iyiyiz. En iyi PhaseNet ile farkımız A’da {gap(A, "phasenet_instance")}, B’de {gap(B, "phasenet_instance")}. Bu aralıklar sıfırı içeriyor, yani ondan iyi olduğumuzu söyleyemeyiz.</p>
      </Part>
      <Part title="Nerede yanılıyor" full>
        <p>{n(RECORDINGS)} kaydın {share("silent")} tanesinde P için hiçbir şey işaretlemedi. {share("off_by_up_to_2s")} kayıtta yarım ile iki saniye arası kaydı, {share("elsewhere")} kayıtta bambaşka bir yeri gösterdi. İlk üç örneği elle seçmedik: her gruptan, gürültüye göre gücü tam ortada olanı aldık.</p>
        <Chart lang={lang} />
        <div className="failures">
          <Failure lang={lang} name="fail-silent" title="Sustu" body={`En sık görülen hata. Dalga gürültüden ancak ${num(GROUPS.silent.snr, lang)} kat güçlü. Uzman burada bir varış işaretlemiş, model görmüyor.`} />
          <Failure lang={lang} name="fail-off" title="Yakın, ama yeterince değil" body="İşaret 0,7 saniye geç. Yarım saniye sınırını geçtiği için hem kaçırılmış hem de yanlış sayıldı." />
          <Failure lang={lang} name="fail-elsewhere" title="Başka yeri gösterdi" body="İki işaret de uzmanınkinden uzakta. Olasılıkları düşük; eşiğin az üstünde." />
          <Failure lang={lang} name="fail-false" title="Sakin kayıtta en emin olduğu yanlış alarm" body="Katalogda burada deprem yok, o yüzden yanlış saydık. Şekli küçük ve yakın bir sarsıntıya benziyor; kataloğa girmemiş bir deprem ya da patlatma olabilir. Kanıtlayamıyoruz." />
        </div>
      </Part>
      <Part title="Neyi yapamaz">
        <ul>
          <li>Erken uyarı veremez. Veri buraya yaklaşık beş dakika sonra ulaşıyor.</li>
          <li>Depremin yerini ve büyüklüğünü bilmez; tek istasyona bakar.</li>
          <li>Patlatmayı ya da başka bir sarsıntıyı depremden ayırmayı öğrenmedi.</li>
          <li>Uzak ve çok zayıf depremleri çoğunlukla kaçırır.</li>
        </ul>
      </Part>
      <Part title="Veri ve koşullar">
        <p>Yer hareketi: Boğaziçi Üniversitesi Kandilli Rasathanesi ve Deprem Araştırma Enstitüsü, KO ağı (<a href="https://doi.org/10.7914/SN/KO">doi.org/10.7914/SN/KO</a>), <a href="https://www.orfeus-eu.org/data/eida/">ORFEUS EIDA</a> üzerinden. Kaynak gösterilerek kullanılabilir; ticari kullanım Boğaziçi Üniversitesi Rektörlüğü’nün yazılı iznini gerektirir. Bu yüzden sitede reklam, sponsor ya da ücretli bir özellik yok ve olmayacak.</p>
        <p>Eğitim: Michelini ve diğerleri, <a href="https://doi.org/10.13127/instance">INSTANCE</a>, 2021, CC BY 4.0. Varış zamanları: International Seismological Centre (2026), <a href="https://doi.org/10.31905/D808B830">On-line Bulletin</a>. Deprem saat ve büyüklükleri: <a href="https://earthquake.usgs.gov/">USGS</a>. Marmara artçıları: <a href="https://www.emsc-csem.org/">EMSC</a>.</p>
        <p>Sunucumuz beş sabit istasyonun verisini en çok dakikada bir ister ve ziyaretçilere kendi kopyasını verir; sayfan Kandilli’ye hiç bağlanmaz. Kodun lisansı MIT. Veriler bizim değildir.</p>
      </Part>
    </Frame>
  );
  return (
    <Frame lang={lang} page="about"><div>
      <h1>A small network, one laptop, {n(RECORDINGS)} exam questions.</h1>
      <p className="lead">In an earthquake the P wave reaches the ground first. Finding the moment it arrives is the first step in working out where the earthquake was. For small earthquakes that moment is lost in noise. Dipses is a student project that looks for it.</p></div>
      <Part title="What it learned from">
        <p>Recordings from Italy only: 12,500 earthquakes and 206,448 recordings of the INSTANCE dataset. Thresholds were chosen on another 450 Italian earthquakes that training never saw. The split was made by earthquake, not by recording, so no earthquake is on both sides.</p>
        <p>No recording from Türkiye was used for training or tuning. That is one reason why we left out the CREW dataset, to which Kandilli contributed; the other is that we could not find a clear licence for it.</p>
      </Part>
      <Part title="How it works">
        <p>It reads ground movement in three directions, in windows of 30.72 seconds, and gives three probabilities 100 times a second: P, S and noise. It has 564,547 parameters and trained for 34 minutes on a laptop graphics card.</p>
        <p>The results on these pages are not prepared in advance. The 2.3 MB model is sent to your browser and reads the recording on your device. We compare the browser&apos;s arithmetic with the program it was trained in on eight real recordings: the same marks, and probabilities that differ by one in a thousand at most.</p>
      </Part>
      <Part title="How it was tested" full>
        <ul>
          <li>Rules and settings were written down first; then the test on Türkiye was run once. The program refuses to run it again.</li>
          <li>Part A: {n(A.event_windows)} recordings of {n(A.earthquakes)} earthquakes reviewed by the ISC. Part B: {n(B.event_windows)} recordings of {n(B.earthquakes)} earthquakes on 30 random days. The right answer is the arrival time reported by Kandilli&apos;s analysts.</li>
          <li>A mark counts as correct within half a second of the analyst&apos;s.</li>
          <li>False alarms were counted in {num(QUIET.hours, lang)} hours of recordings with no earthquake in the catalogue.</li>
        </ul>
        <Results lang={lang} />
        <p>Against the classic method we are ahead by {gap(A, "stalta")} in A and {gap(B, "stalta")} in B: clearly better. Against the best PhaseNet the difference is {gap(A, "phasenet_instance")} in A and {gap(B, "phasenet_instance")} in B. Those intervals contain zero, so we cannot say we are better than it.</p>
      </Part>
      <Part title="Where it fails" full>
        <p>In {share("silent")} of {n(RECORDINGS)} recordings it marked no P at all. In {share("off_by_up_to_2s")} it was half a second to two seconds off, and in {share("elsewhere")} it pointed somewhere else entirely. We did not choose the first three examples by hand: from each group we took the one whose strength against the noise is exactly in the middle.</p>
        <Chart lang={lang} />
        <div className="failures">
          <Failure lang={lang} name="fail-silent" title="It stayed silent" body={`The most common failure. The wave is only ${num(GROUPS.silent.snr, lang)} times as strong as the noise. The analyst marked an arrival here; the model sees none.`} />
          <Failure lang={lang} name="fail-off" title="Close, but not close enough" body="The mark is 0.7 seconds late. Beyond the half-second limit, it counted both as a miss and as a false mark." />
          <Failure lang={lang} name="fail-elsewhere" title="It pointed somewhere else" body="Both marks are far from the analyst's. Their probabilities are low, just above the threshold." />
          <Failure lang={lang} name="fail-false" title="Its surest false alarm in a quiet recording" body="The catalogue has no earthquake here, so we counted it as false. Its shape looks like a small, nearby tremor; it may be an earthquake or a blast that never entered the catalogue. We cannot prove it." />
        </div>
      </Part>
      <Part title="What it cannot do">
        <ul>
          <li>It cannot give early warning. The data gets here about five minutes late.</li>
          <li>It does not know where an earthquake was or how large; it looks at one station.</li>
          <li>It never learned to tell a blast or another tremor from an earthquake.</li>
          <li>It misses most distant and very weak earthquakes.</li>
        </ul>
      </Part>
      <Part title="Data and terms">
        <p>Ground movement: Boğaziçi University Kandilli Observatory and Earthquake Research Institute, KO network (<a href="https://doi.org/10.7914/SN/KO">doi.org/10.7914/SN/KO</a>), through <a href="https://www.orfeus-eu.org/data/eida/">ORFEUS EIDA</a>. It may be used when the source is named; commercial use needs written permission from the Rectorate of Boğaziçi University. That is why this site has no ads, sponsors or paid features, and will not have any.</p>
        <p>Training: Michelini et al., <a href="https://doi.org/10.13127/instance">INSTANCE</a>, 2021, CC BY 4.0. Arrival times: International Seismological Centre (2026), <a href="https://doi.org/10.31905/D808B830">On-line Bulletin</a>. Times and magnitudes of the earthquakes: <a href="https://earthquake.usgs.gov/">USGS</a>. Marmara aftershocks: <a href="https://www.emsc-csem.org/">EMSC</a>.</p>
        <p>Our server asks for five fixed stations at most once a minute and gives visitors its own copy; your page never connects to Kandilli. The code is under the MIT licence. The data is not ours.</p>
      </Part>
    </Frame>
  );
}
