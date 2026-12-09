/**
 * Basit, bellekiçi (in-memory) hız sınırlayıcı.
 *
 * Cloudflare Workers izolatları kısa ömürlüdür; bu yüzden tam dağıtık bir
 * sayaç değildir. Yine de tek bir izolat üzerindeki ani spam'i ve kazara
 * çift tıklamaları engeller. Kritik işlemler ayrıca veritabanında atomik
 * olarak doğrulanır.
 */
type Bucket = { hits: number[]; };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 5000;

export function rateLimit(key: string, max: number, windowMs: number): void {
  const now = Date.now();
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((ts) => now - ts < windowMs);

  if (bucket.hits.length >= max) {
    throw new Error("RATE_LIMITED");
  }

  bucket.hits.push(now);
  buckets.set(key, bucket);

  if (buckets.size > MAX_BUCKETS) {
    // Eski kovaları temizle.
    for (const [k, b] of buckets) {
      if (b.hits.length === 0) buckets.delete(k);
    }
    if (buckets.size > MAX_BUCKETS) buckets.clear();
  }
}
