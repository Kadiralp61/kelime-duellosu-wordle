# Kelimeris

Türkçe kelime oyunu: günlük mod, maraton, Kraliyet Yolculuğu ve sıra tabanlı
düello. Cloudflare Workers üzerinde çalışır; kimlik doğrulama, veritabanı ve
gerçek zamanlı oyun durumu Supabase (Postgres + Auth + RLS) tarafından sağlanır.

Canlı adres: https://kelimeris.com (Worker adı `kiral-oyun` korunur).

## Özellikler

- **Düello:** Oda kur, kodu paylaş, gizli kelimeni seç. 6 tahmin hakkı ve her turda
  90 saniye süre.
- **Günlük Mod:** Her gün tek kelime, 6 tahmin. Seri ve istatistik takibi.
- **Tek Kişilik:** 5/6/7 harfli kelimelerle, üç zorluk seviyesinde pratik.
- **Liderlik Tablosu:** Haftalık sıfırlanan düello ve günlük sıralamaları, tüm
  zamanlar ve geçmiş haftaların şampiyonları.
- **Altın ve Mağaza:** Maç/günlük sonuçlarından altın kazan, mağazadan seri
  kalkanı al.
- **Seri Kalkanı:** Günlük modda kaybedince otomatik harcanır; seri bozulmaz ama
  uzamaz.
- **Hesaplar:** Supabase Auth ile giriş/kayıt; görünen ad ve istatistikler.

## Depo

Tek kaynak: `https://github.com/Kadiralp61/kelime-duellosu-wordle` (`main`
dalı). Eski `web-site` deposu bu proje için kullanılmaz; arşivlenmelidir.

## Gereksinimler

- Node.js 20+ ve npm
- Supabase projesi (Postgres + Auth)
- Cloudflare hesabı (Workers)

## Kurulum

```bash
npm install
cp .env.example .env
# .env içindeki genel Supabase değerlerini doldurun
npm run dev
```

### Ortam değişkenleri

| Değişken                                                     | Açıklama                                                 |
| ------------------------------------------------------------ | -------------------------------------------------------- |
| `SUPABASE_URL` / `VITE_SUPABASE_URL`                         | Supabase proje adresi                                    |
| `SUPABASE_PUBLISHABLE_KEY` / `VITE_SUPABASE_PUBLISHABLE_KEY` | Genel (anon) anahtar                                     |
| `SUPABASE_SERVICE_ROLE_KEY`                                  | **Yalnızca sunucu / yerel geliştirme.** Git'e eklemeyin. |

Üretimde service-role anahtarı secret olarak tanımlanır:

```bash
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
```

## Veritabanı

Şema `supabase/migrations/` altındadır. Oyun tabloları `service_role` dışına
kapalıdır; tüm oyun mantığı `security definer` RPC'ler üzerinden yürür.

**Temiz kurulum:** `20261209120000_secure_rebuild.sql` ve ondan sonraki bütün
dosyaları ad sırasıyla Supabase SQL Editor'de birer kez çalıştırın. Daha eski
(`202607...`) dosyalar gerekmez.

**Canlı proje:** `20261209120000_secure_rebuild.sql` dosyasını **tekrar
çalıştırmayın**, tabloları silip yeniden kurar. Yalnızca henüz çalıştırmadığınız
dosyaları ad sırasıyla çalıştırın. Son eklenenler:

- `20261227100000_lock_profile_progress.sql`: oyuncunun kendi XP, seviye ve hikâye
  ilerlemesini değiştirmesini engeller; maraton kaydındaki hatayı giderir.
- `20261227110000_daily_wheel.sql`: Günlük Şans Çarkı tablosu ve RPC'si.
- `20261227120000_play_sessions.sql`: hikâye ve maratonu sunucuda doğrular. Yeni
  sürüm yayınlanmadan **önce** çalıştırılmalıdır.

Haftalık liderlik, ödüller, altın cüzdanı ve mağaza için bir kez de
`supabase/migrations/20261213130000_weekly_rewards_wallet.sql` dosyasını
çalıştırın. Dosya tamamen ASCII'dir ve tekrar çalıştırılabilir; mevcut oyun
verilerini silmez. Şunları ekler:

- `wallets` + `coin_ledger` (yalnızca `service_role`; profil satırından ayrı).
- `weekly_settlements` + `weekly_awards` ve haftalık liderlik görünümleri.
- `daily_results.shield_used` sütunu ve otomatik seri kalkanı tüketimi.
- `settle_week_istanbul()` ile tembel (lazy) ve idempotent haftalık ödül dağıtımı.

Hafta Pazartesi 00:00 – Pazar 23:59 (Europe/Istanbul) arasıdır. Ödüller, kapanan
haftanın ilk ziyaretinde dağıtılır; ayrı bir cron gerekmez.

## Komutlar

```bash
npm run dev       # Geliştirme sunucusu
npm run build     # Üretim derlemesi (.output/)
npm run preview   # Derlemeyi önizle
npm run lint      # ESLint
npm run format    # Prettier
```

## Dağıtım

```bash
npm run build
npx wrangler deploy --config .output/server/wrangler.json
```

### Yayına alma sırası (ilk kurulum)

Eski canlı sürüm doğrudan tablolara eriştiği için şema yenilenirken kısa bir
kesinti olur. Aşağıdaki sıra ile ilerleyin:

1. **Anahtarı yenile:** Supabase panelinde yeni bir `sb_secret_...` (veya eski
   JWT `service_role`) anahtarı üretin. Daha önce repoya sızan anahtarı iptal
   edin.
2. **Secret'ı tanımla:**
   `npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY`
3. **Şemayı kur:** `supabase/migrations/20261209120000_secure_rebuild.sql`
   ve sonraki dosyaları ad sırasıyla Supabase SQL Editor'de birer kez çalıştırın.
   Şema daha önce kurulduysa yukarıdaki **Canlı proje** adımını izleyin.
4. **Yayınla:** `npm run build` ardından
   `npx wrangler deploy --config .output/server/wrangler.json`.
5. **Duman testi:** Oda kur/katıl, kelime seç, 6 tahmin, süre aşımı, rövanş,
   günlük mod, profil, haftalık liderlik, mağaza ve kalkan kullanımı.

> E-posta doğrulaması şimdilik kapalı tutulacaksa Supabase panelinde
> **Authentication → Providers → Email → Confirm email** ayarını kapatın.

> Supabase ücretsiz planı hareketsizlikte projeyi duraklatabilir. Bu depodaki
> `.github/workflows/supabase-keepalive.yml` iş akışı iki günde bir REST
> üzerinden basit bir sorgu atarak projeyi uyanık tutar. Depo GitHub'da
> durduğu sürece ek bir servise gerek yoktur; Actions kapalıysa harici bir
> izleme servisiyle aynı adresi (`/rest/v1/leaderboard_duel`) periyodik olarak
> çağırabilirsiniz.

Marka adı, açıklama ve kanonik URL `src/config/brand.ts` içinde tek noktadan
yönetilir.
## Lisans
© 2026 Kadiralp Kara. Tüm hakları saklıdır. Bu depo yalnızca portföy ve inceleme amaçlıdır; izinsiz kopyalanamaz, dağıtılamaz veya ticari olarak kullanılamaz.
