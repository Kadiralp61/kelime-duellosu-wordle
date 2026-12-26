/**
 * Kazanılan altının bakiye göstergesine uçması.
 *
 * Göstergeler `data-gold-wallet` ile işaretlenir; başlıktaki sayı
 * `GOLD_CHANGE_EVENT` ile güncellenir.
 */
export const GOLD_CHANGE_EVENT = "wallet-gold-change";

const FLIGHT_MS = 950;
const COIN_SIZE = 34;

const COIN_SVG = `<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true">
<circle cx="24" cy="24" r="22" fill="#B87A16"/><circle cx="24" cy="24" r="20" fill="#F5B027"/>
<circle cx="24" cy="24" r="15.5" fill="#FFD36A" stroke="#C9861B" stroke-width="1.5"/>
<path d="M14.5 30.5 13 18.5l6 4.5 5-8 5 8 6-4.5-1.5 12Z" fill="#8A5310"/>
<path d="M10 17A17 17 0 0 1 20 8.5" fill="none" stroke="#FFF6D8" stroke-width="2.5" stroke-linecap="round"/></svg>`;

/** Başlıktaki altın bakiyesini sayfa yenilenmeden günceller. */
export function announceGold(gold: number): void {
  window.dispatchEvent(new CustomEvent(GOLD_CHANGE_EVENT, { detail: gold }));
}

function findWallet(): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>("[data-gold-wallet]")) {
    const r = el.getBoundingClientRect();
    if (
      r.width > 0 &&
      r.height > 0 &&
      r.top >= 0 &&
      r.left >= 0 &&
      r.bottom <= window.innerHeight &&
      r.right <= window.innerWidth
    ) {
      return el;
    }
  }
  return null;
}

/** Altın uçacaksa `true`: ödül var, bakiye alanı ekranda ve hareket azaltılmamış. */
export function canFlyGold(amount: number): boolean {
  return (
    amount > 0 &&
    typeof Element.prototype.animate === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
    findWallet() !== null
  );
}

/**
 * Altını `from` öğesinden bakiye alanına kavisli bir yolla uçurur ve hedefi
 * parlatır. Uçuş mümkün değilse beklemeden döner.
 */
export async function flyGoldToWallet(from: Element | null, amount: number): Promise<void> {
  const wallet = findWallet();
  if (!from || !wallet || !canFlyGold(amount)) return;

  const a = from.getBoundingClientRect();
  const b = wallet.getBoundingClientRect();
  const start = { x: a.left + a.width / 2, y: a.top + a.height / 2 };
  const end = { x: b.left + Math.min(20, b.width / 2), y: b.top + b.height / 2 };
  // Yay, önce yana açılıp sonra yukarıdaki hedefe süzülür.
  const bend = {
    x: start.x + (end.x - start.x) * 0.15 - 40,
    y: Math.min(start.y, end.y) + Math.abs(start.y - end.y) * 0.18,
  };

  const coin = document.createElement("div");
  coin.dataset.goldCoin = "";
  coin.style.cssText = `position:fixed;left:0;top:0;width:${COIN_SIZE}px;height:${COIN_SIZE}px;z-index:120;pointer-events:none;perspective:320px;filter:drop-shadow(0 0 12px rgba(245,176,39,.85))`;
  const face = document.createElement("div");
  face.style.cssText = "width:100%;height:100%";
  face.innerHTML = COIN_SVG;
  coin.append(face);
  document.body.append(coin);

  const steps = 28;
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    const x = u * u * start.x + 2 * u * t * bend.x + t * t * end.x - COIN_SIZE / 2;
    const y = u * u * start.y + 2 * u * t * bend.y + t * t * end.y - COIN_SIZE / 2;
    const scale = t < 0.2 ? 1 + t * 2 : 1.4 - (t - 0.2) * 0.9;
    return { transform: `translate(${x}px, ${y}px) scale(${scale})` };
  });

  try {
    face.animate([{ transform: "rotateY(0deg)" }, { transform: "rotateY(1440deg)" }], {
      duration: FLIGHT_MS,
      easing: "ease-in-out",
    });
    await coin.animate(frames, {
      duration: FLIGHT_MS,
      easing: "cubic-bezier(0.45, 0.05, 0.4, 1)",
      fill: "forwards",
    }).finished;
  } catch {
    // Animasyon iptal edildiyse pencere yine de kapanmalı.
  } finally {
    coin.remove();
  }

  wallet.animate(
    [
      { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(245,176,39,0)" },
      { transform: "scale(1.2)", boxShadow: "0 0 26px 7px rgba(245,176,39,0.75)", offset: 0.35 },
      { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(245,176,39,0)" },
    ],
    { duration: 480, easing: "ease-out" },
  );
}
