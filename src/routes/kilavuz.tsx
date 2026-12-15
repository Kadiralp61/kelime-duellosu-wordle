import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";
import { BookOpen, Info, MessageCircleHeart, Shield, Sparkles, Flame } from "lucide-react";

export const Route = createFileRoute("/kilavuz")({
  head: () => ({
    meta: [
      { title: pageTitle("Kılavuz") },
      {
        name: "description",
        content: `${BRAND.name} nasıl oynanır, kurallar, ödüller ve sık sorulan sorular.`,
      },
      { property: "og:title", content: pageTitle("Kılavuz") },
    ],
    links: [canonicalLink("/kilavuz")],
  }),
  component: KilavuzPage,
});

function KilavuzPage() {
  return (
    <main className="min-h-screen px-4 py-8 pb-28 md:pb-10">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="pt-2">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#A68DF0]/30 bg-[#A68DF0]/10 px-3 py-1 text-xs font-bold text-[#CBB7FF]">
            <BookOpen className="h-3.5 w-3.5" />
            Kılavuz
          </p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-bold text-white">Nasıl oynanır?</h1>
          <p className="mt-2 text-sm text-[#9E98A8]">
            {BRAND.name} modlarının kuralları, ödüller ve kısa ipuçları burada.
          </p>
        </div>

        <section className="card-soft p-5 sm:p-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#F5B027]" />
            Oyun modları
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <ModeCard
              title="Düello"
              text="Oda kur, kodu paylaş. Aynı kelimeyi sırayla tahmin edin; önce bulan kazanır. Düelloda 6 hak ve 90 saniye tur süresi vardır."
            />
            <ModeCard
              title="Günlük Kelime"
              text="Herkes aynı kelimeyi çözer. 6 deneme hakkın var, günde bir kez oynanır. Seri yaparak liderlikte yüksel."
            />
            <ModeCard
              title="Tek Kişilik"
              text="İstediğin kadar pratik yap. Zorluk ve kelime uzunluğu seçip kendi hızında oyna."
            />
            <ModeCard
              title="Maraton"
              text="Süreye karşı aşama aşama kelime çöz. İlk 3 aşama 150 saniye, sonrakiler 120 saniye. Her aşama biraz daha zorlaşır."
            />
          </div>
        </section>

        <section className="card-soft p-5 sm:p-6 space-y-4">
          <h2 className="text-xl font-bold text-white">Temel kurallar</h2>
          <ul className="space-y-3 text-sm text-[#CFC9D8]">
            <li className="flex gap-3">
              <span className="mt-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#538d4e] text-xs font-bold text-white">A</span>
              <span><strong className="text-white">Yeşil:</strong> Harf doğru ve doğru yerde.</span>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#b59f3b] text-xs font-bold text-white">B</span>
              <span><strong className="text-white">Sarı:</strong> Harf kelimede var ama yeri yanlış.</span>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#3a3a3c] text-xs font-bold text-white">C</span>
              <span><strong className="text-white">Gri:</strong> Harf kelimede yok.</span>
            </li>
          </ul>
          <p className="text-sm text-[#9E98A8]">
            Türkçe karakterler desteklenir: ç, ğ, ı, ö, ş, ü. Geçerli Türkçe kelimeler kabul edilir.
          </p>
        </section>

        <section className="card-soft p-5 sm:p-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Shield className="h-5 w-5 text-[#A68DF0]" />
            Altın, seri kalkanı ve haftalık ödüller
          </h2>
          <div className="mt-4 space-y-3 text-sm text-[#CFC9D8]">
            <p><strong className="text-white">Altın:</strong> Günlük kelimede kazanırsan +15, kaybedersen +3 altın. Düelloda kazanan +30, beraberlik +12, kaybeden +6 altın alır.</p>
            <p><strong className="text-white">Seri kalkanı:</strong> Günlük serini kaybederken kalkanın varsa otomatik kullanılır ve serin bozulmaz. Kalkanı mağazadan 120 altına alabilirsin.</p>
            <p><strong className="text-white">Haftalık liderlik:</strong> Her Pazartesi sıfırlanır (İstanbul saati). Günlükte ilk 3: 100/60/30 altın + 3/2/1 kalkan. Düelloda ilk 3: 100/60/30 altın.</p>
          </div>
        </section>

        <section className="card-soft p-5 sm:p-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Flame className="h-5 w-5 text-[#F5B027]" />
            Maraton ödülleri
          </h2>
          <div className="mt-4 space-y-3 text-sm text-[#CFC9D8]">
            <p><strong className="text-white">Aşama ödülü:</strong> 1–3. aşama: 3 altın, 4. aşamadan itibaren: 5 altın (geçilen her aşama için).</p>
            <p><strong className="text-white">Günlük limit:</strong> Günde en fazla 15 ödüllü koşu. Sonrası pratik sayılır (oynanabilir ama altın vermez).</p>
            <p><strong className="text-white">Koşu sonu:</strong> Süre biterse veya 6 tahmin hakkın dolarsa koşu biter; geçtiğin aşamaların ödülü verilir.</p>
            <p className="text-[#9E98A8]">Not: Maraton ödülü almak için giriş yapmalısın. Misafir olarak oynayabilirsin ama altın kazanamazsın.</p>
          </div>
        </section>

        <section className="card-soft p-5 sm:p-6">
          <h2 className="text-xl font-bold text-white">Sık sorulan sorular</h2>
          <div className="mt-4 space-y-3 text-sm">
            <Faq q="Günlük kelime ne zaman yenilenir?" a="Her gün Türkiye saatine (Europe/Istanbul) göre yenilenir. Herkes aynı kelimeyi görür." />
            <Faq q="Düelloda tur süresi ne kadar?" a="Her oyuncunun turu için 90 saniye süre vardır. Süre dolarsa tur karşı tarafa geçer." />
            <Faq q="Maratonda neden altın alamadım?" a="Giriş yapmamış olabilirsin, günlük 15 ödüllü koşu limitine ulaşmış olabilirsin veya bağlantı/sunucu sorunu yaşanmış olabilir. Giriş yaptığından ve günlük limitin dolmadığından emin ol." />
            <Faq q="Kelime listesi Türkçe mi?" a="Evet. Oyun Türkçe kelime listesiyle çalışır ve Türkçe karakterleri destekler." />
          </div>
        </section>

        <section className="card-soft p-5 sm:p-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Info className="h-5 w-5 text-[#F5B027]" />
            Hakkında
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#CFC9D8]">
            {BRAND.name}, Türkçe kelime severler için hazırlanmış modern bir Wordle deneyimidir. Arkadaşlarınla düello yapabilir, günlük kelimeyi çözebilir, maratonda yarışabilir veya tek kişilik pratik yapabilirsin.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#9E98A8]">
            Geri bildirimlerin oyunu geliştirmemize yardımcı olur.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/iletisim"
              className="inline-flex items-center gap-2 rounded-xl bg-[#F5B027] px-4 py-2.5 text-sm font-bold text-[#18141E] hover:brightness-105 transition"
            >
              <MessageCircleHeart className="h-4 w-4" />
              Öneri gönder
            </Link>
            <Link
              to="/nasil-oynanir"
              className="inline-flex items-center rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/8 transition"
            >
              Nasıl oynanır sayfası
            </Link>
            <Link
              to="/hakkimizda"
              className="inline-flex items-center rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/8 transition"
            >
              Hakkımızda
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

function ModeCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <h3 className="font-bold text-white">{title}</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-[#9E98A8]">{text}</p>
    </div>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <p className="font-semibold text-white">{q}</p>
      <p className="mt-1.5 text-[#9E98A8] leading-relaxed">{a}</p>
    </div>
  );
}
