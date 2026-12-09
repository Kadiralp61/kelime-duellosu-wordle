# Proje Notları

Bu proje Türkçe bir kelime düellosu oyunudur. Cloudflare Workers üzerinde
çalışır, veri ve kimlik doğrulama için Supabase kullanır.

## Geliştirme

- `npm run dev` ile geliştirme sunucusunu başlat.
- `npm run build` üretim çıktısını `.output/` altına üretir.
- Tip kontrolü: `npx tsc --noEmit`.

## Kurallar

- Oyun tablolarına istemciden doğrudan erişilmez; tüm işlemler sunucu
  fonksiyonları ve Supabase RPC'leri üzerinden yürür.
- Service-role anahtarı asla istemci koduna, `.env` dışındaki dosyalara veya
  repoya yazılmaz.
- Marka metinleri ve URL için `src/config/brand.ts` tek kaynaktır.
- Şema değişiklikleri `supabase/migrations/` altına eklenir.
