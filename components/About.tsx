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
        <p>Modelin işaretleri önceden hazırlanmadı. 2,3 MB’lık model ve onu çalıştıran program (sıkıştırılmış 3,8 MB) tarayıcına iner, kaydı senin cihazında okur. Klasik yöntemin ve uzmanın işaretleri ise testten hazır gelir. Tarayıcıdaki hesabı, eğitildiği programın sonucuyla sekiz gerçek kayıtta karşılaştırıyoruz: aynı işaretler, olasılıklarda binde birden az fark.</p>
        <p>Ekrandaki çizgi yalnızca dikey hareketi gösterir. Üç depremin kaydı dışında 1 Hz’in altındaki yavaş salınım süzülmüş, çizgi satıra sığacak kadar büyütülmüştür. Model üç yönü de ham hâliyle alır ve süzmeyi kendisi yapar.</p>
      </Part>
      <Part title="Nasıl sınandı" full>
        <ul>
          <li>Kurallar ve ayarlar önce yazıldı, sonra Türkiye testi tek sefer çalıştırıldı. Program ikinci kez çalışmayı reddediyor.</li>
          <li>A bölümü: dünyadaki deprem kayıtlarını toplayan Uluslararası Sismoloji Merkezi’nin (ISC) gözden geçirdiği {n(A.earthquakes)} depremden {n(A.event_windows)} kayıt. B bölümü: 30 rastgele günden {n(B.earthquakes)} olay, {n(B.event_windows)} kayıt; altı olay ISC’ye göre muhtemelen maden patlatması. Doğru cevap, Kandilli uzmanlarının bildirdiği varış zamanı.</li>
          <li>Doğru sayılmak için uzmanın işaretine en çok yarım saniye uzak olmak gerekiyor.</li>
          <li>F1, bulunan dalgalarla yanlış işaretleri tek sayıda birleştirir: 1 kusursuz, 0 işe yaramaz.</li>
          <li>Uzmanın son işaretinden sonraki fazladan işaretler yanlış sayılmadı, çünkü klasik yöntem ikinci dalgayı ilkinden ayıramaz. Hepsi sayılırsa F1 bizde {f(A.methods.dipses.P_strict.f1)} ve {f(B.methods.dipses.P_strict.f1)}, klasik yöntemde {f(A.methods.stalta.P_strict.f1)} ve {f(B.methods.stalta.P_strict.f1)} olur.</li>
          <li>STA/LTA klasik yöntemdir: yerin son saniyedeki hareketini önceki birkaç saniyeyle karşılaştırır. PhaseNet, 2018’den beri yaygın kullanılan bir sinir ağı; adının yanındaki sözcük hangi veriyle eğitildiğini söyler.</li>
          <li>Yanlış alarmlar, 300 km içinde kataloğa girmiş deprem olmayan {num(QUIET.hours, lang)} saatlik kayıtta sayıldı.</li>
        </ul>
        <Results lang={lang} />
        <p>Klasik yöntemle farkımız A’da {gap(A, "stalta")}, B’de {gap(B, "stalta")}: açıkça iyiyiz. En iyi PhaseNet ile farkımız A’da {gap(A, "phasenet_instance")}, B’de {gap(B, "phasenet_instance")}. Bu aralıklar sıfırı içeriyor, yani ondan iyi olduğumuzu söyleyemeyiz.</p>
      </Part>
      <Part title="Nerede yanılıyor" full>
        <p>{n(RECORDINGS)} kaydın {share("silent")} tanesinde P için hiçbir şey işaretlemedi. {share("off_by_up_to_2s")} kayıtta yarım ile iki saniye arası kaydı, {share("elsewhere")} kayıtta iki saniyeden uzağı gösterdi. İlk üç örneği elle seçmedik: her gruptan, gürültüye göre gücü tam ortada olanı aldık.</p>
        <Chart lang={lang} />
        <div className="failures">
          <Failure lang={lang} name="fail-silent" title="Sustu" body={`Dalga gürültüden ancak ${num(GROUPS.silent.snr, lang)} kat güçlü. Uzman burada bir varış işaretlemiş, model görmüyor.`} />
          <Failure lang={lang} name="fail-off" title="Yakın, ama yeterince değil" body="İşaret 0,7 saniye geç. Yarım saniye sınırını geçtiği için dalga kaçırılmış sayıldı." />
          <Failure lang={lang} name="fail-elsewhere" title="Uzağı gösterdi" body="İlk işaret 47 saniye erken; orada bir dalga görünmüyor. İkincisi 2,6 saniye geç, hareketin gözle görülür biçimde büyüdüğü yerde. İkisinin de olasılığı düşük, eşiğin az üstünde." />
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
        <p>Eğitim: Michelini ve diğerleri, <a href="https://doi.org/10.13127/instance">INSTANCE</a>, 2021, CC BY 4.0. Varış zamanları: International Seismological Centre (2026), <a href="https://doi.org/10.31905/D808B830">On-line Bulletin</a>. Deprem saat ve büyüklükleri: <a href="https://earthquake.usgs.gov/">USGS</a>. Artçılar: <a href="https://www.emsc-csem.org/">EMSC</a>.</p>
        <p>Sunucumuz yalnızca beş sabit istasyonun verisini ister, aldığını en az bir dakika saklar ve ziyaretçilere bu kopyayı verir; sayfan Kandilli’ye hiç bağlanmaz. Kodun lisansı MIT. Veriler bizim değildir.</p>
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
        <p>The model&apos;s marks are not prepared in advance. The 2.3 MB model and the program that runs it (3.8 MB compressed) are sent to your browser and read the recording on your device. The marks of the classic method and the analyst come ready from the test. We compare the browser&apos;s arithmetic with the program it was trained in on eight real recordings: the same marks, and probabilities that differ by less than one in a thousand.</p>
        <p>The line on the screen shows only the vertical movement. Except in the recordings of the three earthquakes, the slow swing below 1 Hz is filtered out and the line is enlarged to fill its row. The model receives all three directions unfiltered and does its own filtering.</p>
      </Part>
      <Part title="How it was tested" full>
        <ul>
          <li>Rules and settings were written down first; then the test on Türkiye was run once. The program refuses to run it again.</li>
          <li>Part A: {n(A.event_windows)} recordings of {n(A.earthquakes)} earthquakes reviewed by the International Seismological Centre (ISC), which collects earthquake records from around the world. Part B: {n(B.event_windows)} recordings of {n(B.earthquakes)} events on 30 random days; the ISC suspects that six of them were mine blasts. The right answer is the arrival time reported by Kandilli&apos;s analysts.</li>
          <li>A mark counts as correct within half a second of the analyst&apos;s.</li>
          <li>F1 combines the waves found and the false marks in one number: 1 is perfect, 0 is useless.</li>
          <li>Extra marks after the analyst&apos;s last one were not counted as false, because the classic method cannot tell the second wave from the first. If all of them count, F1 becomes {f(A.methods.dipses.P_strict.f1)} and {f(B.methods.dipses.P_strict.f1)} for ours, {f(A.methods.stalta.P_strict.f1)} and {f(B.methods.stalta.P_strict.f1)} for the classic method.</li>
          <li>STA/LTA is the classic method: it compares the movement of the last second with the few seconds before. PhaseNet is a neural network in wide use since 2018; the word next to its name says which data it was trained on.</li>
          <li>False alarms were counted in {num(QUIET.hours, lang)} hours of recordings with no catalogued earthquake within 300 km.</li>
        </ul>
        <Results lang={lang} />
        <p>Against the classic method we are ahead by {gap(A, "stalta")} in A and {gap(B, "stalta")} in B: clearly better. Against the best PhaseNet the difference is {gap(A, "phasenet_instance")} in A and {gap(B, "phasenet_instance")} in B. Those intervals contain zero, so we cannot say we are better than it.</p>
      </Part>
      <Part title="Where it fails" full>
        <p>In {share("silent")} of {n(RECORDINGS)} recordings it marked no P at all. In {share("off_by_up_to_2s")} it was half a second to two seconds off, and in {share("elsewhere")} it was more than two seconds off. We did not choose the first three examples by hand: from each group we took the one whose strength against the noise is exactly in the middle.</p>
        <Chart lang={lang} />
        <div className="failures">
          <Failure lang={lang} name="fail-silent" title="It stayed silent" body={`The wave is only ${num(GROUPS.silent.snr, lang)} times as strong as the noise. The analyst marked an arrival here; the model sees none.`} />
          <Failure lang={lang} name="fail-off" title="Close, but not close enough" body="The mark is 0.7 seconds late. That is beyond the half-second limit, so the wave counted as missed." />
          <Failure lang={lang} name="fail-elsewhere" title="It pointed too far away" body="The first mark is 47 seconds early, where no wave can be seen. The second is 2.6 seconds late, where the movement visibly grows. Both probabilities are low, just above the threshold." />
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
        <p>Training: Michelini et al., <a href="https://doi.org/10.13127/instance">INSTANCE</a>, 2021, CC BY 4.0. Arrival times: International Seismological Centre (2026), <a href="https://doi.org/10.31905/D808B830">On-line Bulletin</a>. Times and magnitudes of the earthquakes: <a href="https://earthquake.usgs.gov/">USGS</a>. Aftershocks: <a href="https://www.emsc-csem.org/">EMSC</a>.</p>
        <p>Our server asks only for five fixed stations, keeps each answer for at least a minute and gives visitors that copy; your page never connects to Kandilli. The code is under the MIT licence. The data is not ours.</p>
      </Part>
    </Frame>
  );
}
