import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";

export const Route = createFileRoute("/oyunlar")({
  head: () => ({
    meta: [
      { title: pageTitle("Oyunlar") },
      {
        name: "description",
        content: `${BRAND.name} içindeki tüm oyun modlarını keşfet: maraton, düello, günlük ve tek kişilik Wordle.`,
      },
      { property: "og:title", content: pageTitle("Oyunlar") },
      {
        property: "og:description",
        content: "Maraton, düello, günlük ve tek kişilik Türkçe kelime oyunlarını keşfet.",
      },
    ],
    links: [canonicalLink("/oyunlar")],
  }),
  component: OyunlarPage,
});

function OyunlarPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl sm:text-4xl font-bold">Oyunlar</h1>
      <p className="mt-3 text-muted-foreground">
        Zevkine göre bir mod seç ve tahmin savaşı başlasın.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link to="/maraton" className="card-soft p-6 hover:opacity-90 transition block border border-[#F5B027]/20">
          <div className="text-2xl mb-2">??</div>
          <h2 className="text-xl font-semibold">Maraton</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Süreye karşı aşama aşama kelime çöz. Her aşama zorlaşır, geçtiğin her aşama altın kazandırır.
          </p>
        </Link>

        <Link to="/" className="card-soft p-6 hover:opacity-90 transition block">
          <div className="text-2xl mb-2">??</div>
          <h2 className="text-xl font-semibold">İki Kişilik Düello</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Arkadaşınla bir oda kur, kodu paylaş ve sıra tabanlı Türkçe Wordle oyna.
          </p>
        </Link>

        <Link to="/daily" className="card-soft p-6 hover:opacity-90 transition block">
          <div className="text-2xl mb-2">??</div>
          <h2 className="text-xl font-semibold">Günlük Kelime</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Her gün yeni bir kelime. Serini koru, liderlikte yüksel.
          </p>
        </Link>

        <Link to="/solo" className="card-soft p-6 hover:opacity-90 transition block">
          <div className="text-2xl mb-2">??</div>
          <h2 className="text-xl font-semibold">Tek Kişilik Mod</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sistemin seçtiği gizli Türkçe kelimeyi bul. 5-6-7 harf, kolay/orta/zor.
          </p>
        </Link>
      </div>
    </main>
  );
}
