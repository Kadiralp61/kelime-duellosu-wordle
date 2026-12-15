import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";

export const Route = createFileRoute("/nasil-oynanir")({
  head: () => ({
    meta: [
      { title: pageTitle("Nasıl Oynanır") },
      {
        name: "description",
        content: `${BRAND.name} kuralları ve ipuçları. Türkçe Wordle'da yeşil, sarı ve gri harflerin anlamı.`,
      },
      { property: "og:title", content: pageTitle("Nasıl Oynanır") },
      { property: "og:description", content: `${BRAND.name} kuralları, ipuçları ve stratejiler.` },
    ],
    links: [canonicalLink("/nasil-oynanir")],
  }),
  component: NasilOynanirPage,
});

function NasilOynanirPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl sm:text-4xl font-bold">Nasıl Oynanır</h1>
      <p className="mt-3 text-muted-foreground">
        {BRAND.name}, klasik Wordle deneyimini Türkçe kelimeler ve farklı oyun modlarıyla sunar. Amaç, gizli kelimeyi sınırlı denemede bulmaktır.
      </p>

      <section className="mt-8 space-y-4 text-sm sm:text-base leading-relaxed">
        <div className="card-soft p-5">
          <h2 className="text-xl font-semibold">1. Kelimeyi tahmin et</h2>
          <p className="mt-2 text-muted-foreground">
            Gizli Türkçe kelimeyi tahmin etmek için klavyeyi kullan. Günlük ve düello modlarında 5 harfli kelimeler ve 6 deneme hakkı vardır. Maraton ve tek kişilik modlarda kelime uzunluğu moda göre değişebilir.
          </p>
        </div>
        <div className="card-soft p-5">
          <h2 className="text-xl font-semibold">2. Renkleri oku</h2>
          <ul className="mt-2 space-y-2 text-muted-foreground">
            <li><span className="inline-block px-2 py-0.5 rounded tile-correct">Yeşil</span> ? Harf doğru ve doğru yerde.</li>
            <li><span className="inline-block px-2 py-0.5 rounded tile-present">Sarı</span> ? Harf kelimede var ama başka yerde.</li>
            <li><span className="inline-block px-2 py-0.5 rounded tile-absent">Gri</span> ? Harf kelimede yok.</li>
          </ul>
        </div>
        <div className="card-soft p-5">
          <h2 className="text-xl font-semibold">3. Modunu seç</h2>
          <ul className="mt-2 space-y-2 text-muted-foreground list-disc pl-5">
            <li><strong className="text-foreground">Günlük:</strong> Herkes aynı kelimeyi çözer, günde 1 kez.</li>
            <li><strong className="text-foreground">Düello:</strong> Oda kur, kodu paylaş; aynı kelimeyi sırayla çözün. Tur süresi 90 saniye.</li>
            <li><strong className="text-foreground">Maraton:</strong> Süreye karşı aşama aşama ilerle; her aşama biraz daha zor.</li>
            <li><strong className="text-foreground">Tek kişilik:</strong> İstediğin kadar pratik yap.</li>
          </ul>
        </div>
        <div className="card-soft p-5">
          <h2 className="text-xl font-semibold">4. İpuçları</h2>
          <ul className="mt-2 space-y-2 text-muted-foreground list-disc pl-5">
            <li>İlk tahminde farklı sesli harfler içeren kelimeler dene.</li>
            <li>Gri harfleri tekrar kullanma, sarı harflerin yerini değiştir.</li>
            <li>Türkçe karakterleri (ç, ğ, ı, ö, ş, ü) göz ardı etme.</li>
            <li>Maratonda hızlı ama kontrollü oyna; süre biterse koşu sona erer.</li>
          </ul>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/daily" className="inline-flex items-center rounded-xl bg-[#F5B027] px-4 py-2.5 text-sm font-bold text-[#18141E]">Günlük oyna</Link>
        <Link to="/kilavuz" className="inline-flex items-center rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-foreground">Kılavuz</Link>
      </div>
    </main>
  );
}
