import { createFileRoute } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";

export const Route = createFileRoute("/hakkimizda")({
  head: () => ({
    meta: [
      { title: pageTitle("Hakkımızda") },
      {
        name: "description",
        content: `${BRAND.name}'nun hikayesi: Türkçe kelime severler için tasarlanmış modern bir Wordle deneyimi.`,
      },
      { property: "og:title", content: pageTitle("Hakkımızda") },
      {
        property: "og:description",
        content: "Türkçe kelime severler için tasarlanmış modern bir Wordle deneyimi.",
      },
    ],
    links: [canonicalLink("/hakkimizda")],
  }),
  component: HakkimizdaPage,
});

function HakkimizdaPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl sm:text-4xl font-bold">Hakkımızda</h1>
      <p className="mt-4 text-muted-foreground leading-relaxed">
        {BRAND.name}, Türkçe kelime severler için tasarlanmış modern bir Wordle deneyimidir.
        Amacımız arkadaşlarla ve tek başına oynanabilen, hızlı ve keyifli bir kelime oyunu sunmak.
      </p>
      <p className="mt-4 text-muted-foreground leading-relaxed">
        Küçük bir ekip tarafından hazırlandık ve her gün yeni kelimeler, yeni modlar eklemek için
        çalışıyoruz. Geri bildirimleriniz bize yol gösteriyor.
      </p>
    </main>
  );
}
