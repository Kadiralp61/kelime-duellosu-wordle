import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";

export const Route = createFileRoute("/gizlilik")({
  head: () => ({
    meta: [
      { title: pageTitle("Gizlilik Politikası") },
      {
        name: "description",
        content: `${BRAND.name} gizlilik politikası. Hangi verilerin işlendiğini, çerezleri ve iletişim bilgilerini açıklar.`,
      },
      { property: "og:title", content: pageTitle("Gizlilik Politikası") },
      { property: "og:description", content: "Verilerinizi nasıl işlediğimize dair açıklamalar." },
    ],
    links: [canonicalLink("/gizlilik")],
  }),
  component: GizlilikPage,
});

function GizlilikPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl sm:text-4xl font-bold">Gizlilik Politikası</h1>
      <p className="mt-4 text-sm text-muted-foreground">Son güncelleme: 15 Aralık 2026</p>

      <div className="mt-6 space-y-4 text-muted-foreground leading-relaxed">
        <p>
          {BRAND.name} olarak gizliliğine önem veriyoruz. Bu politika, {BRAND.domain} web sitesi ve {BRAND.name} mobil uygulamasını kullandığında hangi bilgilerin işlendiğini, bu bilgilerin nasıl kullanıldığını ve hangi seçeneklere sahip olduğunu açıklar.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">İşlenen Bilgiler</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li><span className="text-foreground font-medium">Hesap bilgileri:</span> Google ile giriş yaparsan adın, e-posta adresin ve profil görselin gibi hesap bilgileri saklanabilir.</li>
          <li><span className="text-foreground font-medium">Oyun verileri:</span> Oyun sonuçların, skorların, sıralama bilgilerin, maç/oda geçmişin ve mağaza/cüzdan bakiyen gibi oyun içi veriler tutulur.</li>
          <li><span className="text-foreground font-medium">Teknik veriler:</span> Cihaz/tarayıcı türü, yaklaşık kullanım bilgileri, hata kayıtları ve güvenlik amacıyla IP/istek bilgileri işlenebilir.</li>
          <li><span className="text-foreground font-medium">Yerel veriler:</span> Misafir adı, tema ve bazı oyun tercihleri tarayıcında/cihazda yerel olarak saklanabilir.</li>
        </ul>

        <h2 className="text-xl font-semibold text-foreground mt-6">Verilerin Kullanım Amaçları</h2>
        <ul className="list-disc pl-6 space-y-2">
          <li>Hesap oluşturma ve oturum açma işlemlerini yürütmek.</li>
          <li>Oyun modlarını, düello odalarını, liderlik tablolarını ve ödül/cüzdan sistemini çalıştırmak.</li>
          <li>Hile, kötüye kullanım ve teknik sorunları tespit etmek; hizmet güvenliğini sağlamak.</li>
          <li>Performansı ölçmek ve deneyimi iyileştirmek.</li>
        </ul>

        <h2 className="text-xl font-semibold text-foreground mt-6">Çerezler ve Benzer Teknolojiler</h2>
        <p>
          Web sitesinde oturum, tercih ve güvenlik amaçlı çerezler veya benzer teknolojiler kullanılabilir. Ayrıca kullanım istatistiklerini anlamak için analiz araçları kullanılabilir. Tarayıcı ayarlarından çerezleri sınırlayabilir veya silebilirsin; bu durumda bazı özellikler düzgün çalışmayabilir.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Reklamlar</h2>
        <p>
          Web sürümünde reklam gösterimi için üçüncü taraf reklam hizmetleri (ör. Google AdSense) kullanılabilir. Bu hizmetler, reklam sunumu ve ölçümü için çerez veya benzeri tanımlayıcılar kullanabilir. Mobil uygulamada gösterilecek reklamlar uygulama içi reklam sağlayıcıları üzerinden sunulabilir; web ve mobil reklamlar aynı altyapıda olmak zorunda değildir.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Üçüncü Taraf Hizmetler</h2>
        <p>
          Hizmetin çalışması için altyapı ve kimlik doğrulama sağlayıcıları kullanılabilir (ör. Supabase, Google ile giriş, barındırma/analiz hizmetleri). Bu sağlayıcılar verileri kendi politikalarına göre işler.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Veri Saklama ve Güvenlik</h2>
        <p>
          Veriler, hizmeti sunmak için gerekli olduğu süre boyunca saklanır. Verileri korumak için makul teknik ve idari önlemler uygulanır; ancak internet üzerinden aktarımın tamamen güvenli olduğu garanti edilemez.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Hakların ve İletişim</h2>
        <p>
          Verilerinle ilgili soruların veya taleplerin için <a className="text-foreground underline" href={`mailto:${BRAND.email}`}>{BRAND.email}</a> adresine yazabilir veya <Link to="/iletisim" className="text-foreground underline">İletişim</Link> sayfasını kullanabilirsin.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Çocukların Gizliliği</h2>
        <p>
          {BRAND.name} genel kitleye yönelik bir kelime oyunudur. Ebeveynler ve vasiler, çocukların çevrim içi paylaşımları konusunda rehberlik etmelidir.
        </p>

        <h2 className="text-xl font-semibold text-foreground mt-6">Değişiklikler</h2>
        <p>
          Bu politika zaman zaman güncellenebilir. Güncel sürüm her zaman bu sayfada yayımlanır.
        </p>
      </div>
    </main>
  );
}
