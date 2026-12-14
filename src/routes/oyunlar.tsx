import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";

export const Route = createFileRoute("/oyunlar")({
  head: () => ({
    meta: [
      { title: pageTitle("Oyunlar") },
      {
        name: "description",
        content: `${BRAND.name} i?indeki t?m oyun modlar?n? ke?fet: maraton, d?ello, g?nl?k ve tek ki?ilik Wordle.`,
      },
      { property: "og:title", content: pageTitle("Oyunlar") },
      {
        property: "og:description",
        content: "Maraton, d?ello, g?nl?k ve tek ki?ilik T?rk?e kelime oyunlar?n? ke?fet.",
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
        Zevkine g?re bir mod se? ve tahmin sava?? ba?las?n.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link to="/maraton" className="card-soft p-6 hover:opacity-90 transition block border border-[#F5B027]/20">
          <div className="text-2xl mb-2">??</div>
          <h2 className="text-xl font-semibold">Maraton</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            S?reye kar?? a?ama a?ama kelime ??z. Her a?ama zorla??r, ge?ti?in her a?ama alt?n kazand?r?r.
          </p>
        </Link>

        <Link to="/" className="card-soft p-6 hover:opacity-90 transition block">
          <div className="text-2xl mb-2">??</div>
          <h2 className="text-xl font-semibold">?ki Ki?ilik D?ello</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Arkada??nla bir oda kur, kodu payla? ve s?ra tabanl? T?rk?e Wordle oyna.
          </p>
        </Link>

        <Link to="/daily" className="card-soft p-6 hover:opacity-90 transition block">
          <div className="text-2xl mb-2">??</div>
          <h2 className="text-xl font-semibold">G?nl?k Kelime</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Her g?n yeni bir kelime. Serini koru, liderlikte y?ksel.
          </p>
        </Link>

        <Link to="/solo" className="card-soft p-6 hover:opacity-90 transition block">
          <div className="text-2xl mb-2">??</div>
          <h2 className="text-xl font-semibold">Tek Ki?ilik Mod</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sistemin se?ti?i gizli T?rk?e kelimeyi bul. 5-6-7 harf, kolay/orta/zor.
          </p>
        </Link>
      </div>
    </main>
  );
}
