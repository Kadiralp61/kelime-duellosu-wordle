import { createFileRoute } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";

export const Route = createFileRoute("/kullanim-sartlari")({
  head: () => ({
    meta: [
      { title: pageTitle("Kullanım Şartları") },
      {
        name: "description",
        content: `${BRAND.name} kullanım şartları ve hizmet koşulları.`,
      },
      { property: "og:title", content: pageTitle("Kullanım Şartları") },
      { property: "og:description", content: `${BRAND.name} kullanım şartları.` },
    ],
    links: [canonicalLink("/kullanim-sartlari")],
  }),
  component: SartlarPage,
});

function SartlarPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl sm:text-4xl font-bold">Kullanım Şartları</h1>
      <p className="mt-4 text-sm text-muted-foreground">Son güncelleme: 14 Aralık 2026</p>
      <div className="mt-6 space-y-4 text-muted-foreground leading-relaxed">
        <p>{BRAND.name} web sitesini ve mobil uygulamasını kullanarak aşağıdaki şartları kabul etmiş olursunuz.</p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Hizmetin Kullanımı</h2>
        <p>
          Hizmeti kişisel ve eğlence amaçlı kullanabilirsiniz. Hizmeti kötüye kullanan, diğer oyuncuları rahatsız eden, otomatik araçlarla/botlarla oynayan veya güvenliği tehdit eden hesaplar kısıtlanabilir veya askıya alınabilir.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Hesaplar</h2>
        <p>
          Hesabının güvenliğinden sen sorumlusun. Hesap oluştururken doğru bilgi vermeli ve başkalarının hesabına izinsiz erişmemelisin.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Sanal Öğeler</h2>
        <p>
          Oyun içindeki altın, kalkan ve benzeri öğeler sanal oyun öğeleridir; gerçek para değeri taşımaz, devredilemez ve nakde çevrilemez.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Fikri Mülkiyet</h2>
        <p>
          Oyun içindeki tasarım, logo, metin ve yazılım varlıkları {BRAND.name}'na aittir. İzinsiz kopyalanamaz veya ticari amaçla kullanılamaz.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Sorumluluk Sınırı</h2>
        <p>
          Hizmet "olduğu gibi" sunulur. Kesintisiz veya hatasız çalışacağı garanti edilmez. Hizmet kesintileri, veri kayıpları veya üçüncü taraf hizmetlerinden kaynaklanan sorunlardan dolayı sorumluluk, yasal olarak izin verilen ölçüde sınırlıdır.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Değişiklikler</h2>
        <p>
          Bu şartlar zaman zaman güncellenebilir. Güncellenmiş şartlar bu sayfada yayımlandığı anda geçerli olur.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">İletişim</h2>
        <p>Soruların için <a className="text-foreground underline" href={`mailto:${BRAND.email}`}>{BRAND.email}</a> adresine yazabilirsin.</p>
      </div>
    </main>
  );
}
