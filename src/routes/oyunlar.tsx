import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, Flame, Puzzle, Swords, type LucideIcon } from "lucide-react";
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

function IconBadge({
  icon: Icon,
  iconClass,
  badgeClass,
}: {
  icon: LucideIcon;
  iconClass: string;
  badgeClass: string;
}) {
  return (
    <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${badgeClass}`}>
      <Icon className={iconClass} />
    </span>
  );
}

function OyunlarPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl sm:text-4xl font-bold">Oyunlar</h1>
      <p className="mt-3 text-muted-foreground">
        Zevkine göre bir mod seç ve tahmin savaşı başlasın.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
        <Link
          to="/maraton"
          className="card-soft block border border-[#F5B027]/20 p-6 transition hover:border-[#F5B027]/45 hover:shadow-[0_10px_30px_rgba(245,176,39,0.12)]"
        >
          <IconBadge
            icon={Flame}
            iconClass="h-5 w-5 text-[#F5B027]!"
            badgeClass="border border-[#F5B027]/30 bg-[#F5B027]/10"
          />
          <h2 className="mt-2 text-xl font-semibold">Maraton</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Süreye karşı aşama aşama kelime çöz. Her aşama zorlaşır, geçtiğin her aşama altın kazandırır.
          </p>
        </Link>

        <Link
          to="/"
          className="card-soft block border border-[#A68DF0]/20 p-6 transition hover:border-[#F5B027]/45 hover:shadow-[0_10px_30px_rgba(245,176,39,0.12)]"
        >
          <IconBadge
            icon={Swords}
            iconClass="h-5 w-5 text-[#A68DF0]!"
            badgeClass="border border-[#A68DF0]/30 bg-[#A68DF0]/10"
          />
          <h2 className="mt-2 text-xl font-semibold">İki Kişilik Düello</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Arkadaşınla bir oda kur, kodu paylaş ve sıra tabanlı Türkçe Wordle oyna.
          </p>
        </Link>

        <Link
          to="/daily"
          className="card-soft block border border-sky-400/20 p-6 transition hover:border-[#F5B027]/45 hover:shadow-[0_10px_30px_rgba(245,176,39,0.12)]"
        >
          <IconBadge
            icon={CalendarDays}
            iconClass="h-5 w-5 text-sky-400!"
            badgeClass="border border-sky-400/30 bg-sky-400/10"
          />
          <h2 className="mt-2 text-xl font-semibold">Günlük Kelime</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Her gün yeni bir kelime. Serini koru, liderlikte yüksel.
          </p>
        </Link>

        <Link
          to="/solo"
          className="card-soft block border border-[#A68DF0]/20 p-6 transition hover:border-[#F5B027]/45 hover:shadow-[0_10px_30px_rgba(245,176,39,0.12)]"
        >
          <IconBadge
            icon={Puzzle}
            iconClass="h-5 w-5 text-[#A68DF0]!"
            badgeClass="border border-[#A68DF0]/30 bg-[#A68DF0]/10"
          />
          <h2 className="mt-2 text-xl font-semibold">Tek Kişilik Mod</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sistemin seçtiği gizli Türkçe kelimeyi bul. 5-6-7 harf, kolay/orta/zor.
          </p>
        </Link>
      </div>
    </main>
  );
}
