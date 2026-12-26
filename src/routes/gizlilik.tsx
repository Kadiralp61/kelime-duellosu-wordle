import { createFileRoute, Link } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle, siteUrl } from "@/config/brand";

export const Route = createFileRoute("/gizlilik")({
  head: () => ({
    meta: [
      { title: pageTitle("Gizlilik Politikası") },
      {
        name: "description",
        content: `${BRAND.name} gizlilik politikası: toplanan veriler, kullanım amaçları, çerezler, üçüncü taraf hizmetler ve hesap silme.`,
      },
      { property: "og:title", content: pageTitle("Gizlilik Politikası") },
      {
        property: "og:description",
        content: `${BRAND.name} verilerinizi nasıl işlediğini ve hesabınızı nasıl kalıcı olarak silebileceğinizi açıklar.`,
      },
    ],
    links: [canonicalLink("/gizlilik")],
  }),
  component: GizlilikPage,
});

function Section({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 rounded-2xl border border-white/8 bg-[#25202E]/80 p-5 sm:p-6">
      <h2 className="text-lg font-extrabold text-[#F5B027]">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-[#CFC9D8]">{children}</div>
    </section>
  );
}

function GizlilikPage() {
  return (
    <main className="min-h-screen px-4 py-10 pb-28 md:pb-14">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="rounded-3xl border border-[#F5B027]/25 bg-[linear-gradient(160deg,#25202E_0%,#18141E_100%)] p-6 sm:p-8">
          <p className="inline-flex items-center rounded-full border border-[#F5B027]/35 bg-[#F5B027]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F7CC72]">
            Kraliyet Bilgilendirmesi
          </p>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold text-white">
            {BRAND.name} Gizlilik Politikası
          </h1>
          <p className="mt-2 text-xs font-semibold text-[#9E98A8]">Son güncelleme: 26 Aralık 2026</p>
          <p className="mt-4 text-sm leading-relaxed text-[#CFC9D8]">
            {BRAND.name} olarak gizliliğine önem veriyoruz. Bu politika, {siteUrl("/")} web sitesi ve{" "}
            {BRAND.name} mobil uygulamasını kullandığında hangi bilgilerin işlendiğini, bu bilgilerin
            hangi amaçlarla kullanıldığını ve verilerin üzerindeki haklarını açıklar.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[#CFC9D8]">
            Kayıt olarak Gizlilik Politikası ve{" "}
            <a href="#kvkk" className="font-bold text-[#F5B027] underline underline-offset-4 hover:brightness-110">
              KVKK Aydınlatma Metni
            </a>
            &apos;ni kabul etmiş olursunuz.
          </p>
        </div>

        <Section title="Toplanan Veriler">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <span className="font-bold text-white">Hesap bilgileri:</span> E-posta adresin, görünen
              adın / kullanıcı adın ve seçtiğin avatar (veya avatar görseli bağlantısı).
            </li>
            <li>
              <span className="font-bold text-white">Oyun ilerlemesi:</span> Günlük, Maraton, Düello,
              Tek Kişilik ve Kraliyet Yolculuğu sonuçları; tahmin geçmişi, bölüm ilerlemesi, seri ve
              kazanma istatistikleri.
            </li>
            <li>
              <span className="font-bold text-white">Oyun ödülleri:</span> Yıldızlar, altın bakiyesi,
              seri kalkanları, seviye ve XP, satın alınan avatarlar ile ödül/geçmiş kayıtları.
            </li>
            <li>
              <span className="font-bold text-white">Liderlik tablosu:</span> Haftalık ve tüm zamanlar
              sıralamalarında görünen kullanıcı adı, skor/istatistik ve sıralama bilgileri.
            </li>
            <li>
              <span className="font-bold text-white">Teknik ve güvenlik verileri:</span> Cihaz/tarayıcı
              türü, hata kayıtları, IP/istek bilgileri ve hile/kötüye kullanımı önleme kayıtları.
            </li>
          </ul>
        </Section>

        <Section title="Verilerin Kullanım Amaçları">
          <ul className="list-disc space-y-2 pl-5">
            <li>Hesap oluşturma, giriş yapma ve oturum yönetimi.</li>
            <li>Oyun modlarının, düello odalarının, yıldız/altın/XP ödül sisteminin ve mağazanın çalıştırılması.</li>
            <li>Liderlik tablolarının ve haftalık ödüllerin hesaplanması.</li>
            <li>Hile, kötüye kullanım ve teknik sorunların tespiti; hizmetin güvenliği ve iyileştirilmesi.</li>
            <li>Yasal yükümlülükler ve kullanıcı taleplerinin (ör. hesap silme) yerine getirilmesi.</li>
          </ul>
        </Section>

        <Section title="Üçüncü Taraf Hizmetler">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <span className="font-bold text-white">Supabase:</span> Kimlik doğrulama, PostgreSQL
              veritabanı ve oyun verilerinin saklanması.
            </li>
            <li>
              <span className="font-bold text-white">Cloudflare:</span> Web sitesi ve Worker
              barındırması, güvenlik, statik dosya ve alan adı (kelimeris.com) sunumu.
            </li>
            <li>
              <span className="font-bold text-white">Google Analytics:</span> Anonimleştirilmiş
              kullanım istatistikleri ve performans ölçümü.
            </li>
            <li>
              <span className="font-bold text-white">Google AdSense / AdMob (ileride aktif olursa):</span>{" "}
              Web veya mobil uygulamada reklam gösterimi başladığında reklam sunumu, ölçüm ve
              kişiselleştirme için çerez veya benzeri tanımlayıcılar kullanılabilir; bu durumda politika
              güncellenir.
            </li>
          </ul>
          <p>
            Bu sağlayıcılar verileri kendi gizlilik politikalarına göre işler. Reklam veya analiz
            hizmetleri etkinleştiğinde ilgili ayarlar ve açıklamalar bu sayfada güncellenir.
          </p>
        </Section>

        <Section title="Çerezler ve localStorage">
          <p>
            Oturumunun korunması, güvenlik ve kullanıcı tercihleri için çerezler ile tarayıcı{" "}
            <span className="font-bold text-white">localStorage</span> alanları kullanılır. Örneğin
            ses aç/kapa tercihi ve oturum bilgileri cihazında saklanır; bu anahtarlar üçüncü taraflarla
            paylaşılmaz. Tarayıcı ayarlarından çerezleri sınırlayabilir veya silebilirsin; bazı
            özellikler (ör. girişli oturum) düzgün çalışmayabilir.
          </p>
        </Section>

        <Section title="Hesabını Silme ve Verilerinin Kaldırılması">
          <p>
            Hesabını ve ilişkili tüm oyun verilerini (profil, ilerleme, yıldız/altın/XP, cüzdan,
            avatarlar, günlük maç ve liderlik kayıtları) kalıcı olarak silebilirsin. Bunun için{" "}
            <Link
              to="/hesap-sil"
              className="font-bold text-[#F5B027] underline underline-offset-4 hover:brightness-110"
            >
              /hesap-sil
            </Link>{" "}
            sayfasını kullanabilir veya giriş yaptıktan sonra Profil sayfasındaki &quot;Hesabımı
            Sil&quot; bölümünden işlemi tamamlayabilirsin. Silme işlemi geri alınamaz.
          </p>
        </Section>

        <Section title="Veri Saklama ve Güvenlik">
          <p>
            Veriler, hizmeti sunmak ve yasal yükümlülükleri yerine getirmek için gerekli olduğu sürece
            saklanır. Verileri korumak için makul teknik ve idari önlemler uygulanır; ancak internet
            üzerinden aktarımın mutlak güvenliği garanti edilemez.
          </p>
        </Section>

        <Section id="kvkk" title="KVKK Aydınlatma Metni">
          <p>
            Kişisel verilerin, 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında,
            yukarıda belirtilen amaçlarla ve belirtilen hizmet sağlayıcılar aracılığıyla işlenir.
          </p>
          <p>
            KVKK&apos;nın 11. maddesi uyarınca verilerinin işlenip işlenmediğini öğrenme, bilgi talep
            etme, düzeltilmesini veya silinmesini isteme ve işlenmesine itiraz etme haklarına sahipsin.
            Taleplerini {BRAND.email} adresine iletebilirsin.
          </p>
        </Section>

        <Section title="Hakların, Çocukların Gizliliği ve İletişim">
          <p>
            Verilerinle ilgili soru, düzeltme veya silme taleplerin için{" "}
            <a
              className="font-bold text-[#F5B027] underline underline-offset-4 hover:brightness-110"
              href={`mailto:${BRAND.email}`}
            >
              {BRAND.email}
            </a>{" "}
            adresine yazabilir veya{" "}
            <Link
              to="/iletisim"
              className="font-bold text-[#F5B027] underline underline-offset-4 hover:brightness-110"
            >
              İletişim
            </Link>{" "}
            sayfasını kullanabilirsin.
          </p>
          <p>
            {BRAND.name} genel kitleye yönelik bir kelime oyunudur. Ebeveynler ve vasiler,
            çocukların çevrim içi paylaşımları ve hesap kullanımı konusunda rehberlik etmelidir.
          </p>
          <p>
            Bu politika zaman zaman güncellenir; güncel sürüm her zaman bu sayfada yayımlanır.
          </p>
        </Section>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/hesap-sil"
            className="inline-flex items-center rounded-xl border border-[#F5B027]/40 bg-[#F5B027]/10 px-4 py-2.5 text-sm font-bold text-[#F5B027] hover:bg-[#F5B027]/20 transition"
          >
            Hesabımı Sil
          </Link>
          <Link
            to="/"
            className="inline-flex items-center rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition"
          >
            Ana sayfa
          </Link>
        </div>
      </div>
    </main>
  );
}
