import { useEffect, useMemo, useState } from "react";

type Piece = { left: number; delay: number; dur: number; size: number; rot: number; color: string; drift: number };

const COLORS = ["#F5B027", "#FDE68A", "#A68DF0", "#8FE0B0", "#FFFFFF", "#FF7AA2"];

export function ConfettiBurst({ show }: { show: boolean }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!show) return;
    setOn(true);
    const t = setTimeout(() => setOn(false), 1800);
    return () => clearTimeout(t);
  }, [show]);

  const pieces = useMemo<Piece[]>(() => {
    return Array.from({ length: 36 }).map((_, i) => ({
      left: (i * 97) % 100,
      delay: (i % 10) * 0.03,
      dur: 1.1 + (i % 7) * 0.09,
      size: 6 + (i % 4) * 3,
      rot: (i * 37) % 360,
      color: COLORS[i % COLORS.length],
      drift: ((i % 5) - 2) * 18,
    }));
  }, []);

  if (!on) return null;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            left: `${p.left}%`,
            top: "-10px",
            width: p.size,
            height: p.size * 1.6,
            background: p.color,
            borderRadius: 2,
            opacity: 0.95,
            transform: `rotate(${p.rot}deg)`,
            animation: `confetti-fall ${p.dur}s ease-out ${p.delay}s forwards`,
            // @ts-expect-error css var
            "--drift": `${p.drift}px`,
          }}
        />
      ))}
      <style>{`
        @keyframes confetti-fall {
          0% { transform: translate3d(0,0,0) rotate(0deg); opacity: 1; }
          100% { transform: translate3d(var(--drift), 220px, 0) rotate(360deg); opacity: 0; }
        }
      `}</style>
    </div>
  );
}
