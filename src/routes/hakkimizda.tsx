import { createFileRoute } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";

export const Route = createFileRoute("/hakkimizda")({
  head: () => ({
    meta: [
      { title: pageTitle("Hakkımızda") },
      {
        name: "description",
        content: `${BRAND.name} hakkında: Türkçe kelime severler için hazırlanmış modern bir Wordle deneyimi.`,
      },
      { property: "og:title", content: pageTitle("Hakkımızda") },
      {
        property: "og:description",
        content: "Türkçe kelime severler için hazırlanmış modern bir Wordle deneyimi.",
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
      <div className="mt-6 space-y-4 text-muted-foreground leading-relaxed">
        <p>
          {BRAND.name}, Türkçe kelime severler için hazırlanmış modern bir Wordle deneyimidir. Amacımız; arkadaşlarla yarışabileceğin, günlük rutine ekleyebileceğin ve tek başına pratik yapabileceğin hızlı, temiz bir kelime oyunu sunmak.
        </p>
        <p>
          Oyunda günlük kelime, arkadaşla düello, maraton ve tek kişilik pratik modları bulunur. Türkçe karakter desteği, mobil uyumlu arayüz ve adil sıralama mantığı üzerine odaklanıyoruz.
        </p>
        <p>
          {BRAND.name} küçük bir ekip tarafından geliştiriliyor. Yeni modlar, kelime listesi iyileştirmeleri ve performans güncellemeleri düzenli olarak yayınlanır.
        </p>
        <h2 className="text-xl font-semibold text-foreground mt-6">Neye inanıyoruz?</h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>Kelime oyunları basit ama kaliteli olmalı.</li>
          <li>Türkçe karakterler ve Türkçe kelime hissi doğru olmalı.</li>
          <li>Rekabet adil, ödüller şeffaf olmalı.</li>
          <li>Oyuncu geri bildirimi ürünü şekillendirmeli.</li>
        </ul>
        <p>
          Geri bildirimlerin bizim için değerli. Öneri veya hata bildirimi için <a className="text-foreground underline" href={`mailto:${BRAND.email}`}>{BRAND.email}</a> adresine yazabilirsin.
        </p>
      </div>
    </main>
  );
}
