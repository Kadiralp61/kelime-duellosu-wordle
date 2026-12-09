import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  getLeaderboard,
  type DailyLeaderboardRow,
  type DuelLeaderboardRow,
} from "@/lib/leaderboard.functions";
import { describeError } from "@/lib/messages";
import { pageTitle, BRAND, canonicalLink } from "@/config/brand";

export const Route = createFileRoute("/liderlik")({
  head: () => ({
    meta: [
      { title: pageTitle("Liderlik Tablosu") },
      {
        name: "description",
        content: `${BRAND.name} liderlik tablosu: düello ve günlük modda en iyi oyuncular.`,
      },
      { property: "og:title", content: pageTitle("Liderlik Tablosu") },
    ],
    links: [canonicalLink("/liderlik")],
  }),
  component: LeaderboardPage,
});

type Tab = "duel" | "daily";

function LeaderboardPage() {
  const fetchBoard = useServerFn(getLeaderboard);
  const [tab, setTab] = useState<Tab>("duel");
  const [duel, setDuel] = useState<DuelLeaderboardRow[]>([]);
  const [daily, setDaily] = useState<DailyLeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void fetchBoard()
      .then((res) => {
        if (!mounted) return;
        setDuel(res.duel);
        setDaily(res.daily);
        setErr(null);
      })
      .catch((e) => {
        if (mounted) setErr(describeError(e, "Liderlik tablosu yüklenemedi."));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [fetchBoard]);

  const rows = tab === "duel" ? duel : daily;

  return (
    <main className="min-h-screen px-4 py-10 pt-20 sm:pt-24">
      <div className="mx-auto max-w-3xl">
        <div className="text-center mb-6">
          <h1 className="text-3xl sm:text-4xl font-bold">🏆 Liderlik Tablosu</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Düello ve günlük modda en iyi oyuncular.
          </p>
        </div>

        <div className="flex bg-secondary p-1 rounded-xl mb-5 max-w-sm mx-auto">
          <button
            onClick={() => setTab("duel")}
            className={`flex-1 py-2 text-sm font-bold rounded-lg transition ${
              tab === "duel"
                ? "bg-card text-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Düello
          </button>
          <button
            onClick={() => setTab("daily")}
            className={`flex-1 py-2 text-sm font-bold rounded-lg transition ${
              tab === "daily"
                ? "bg-card text-foreground shadow"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Günlük
          </button>
        </div>

        {loading && <p className="text-center text-muted-foreground py-10">Yükleniyor…</p>}
        {err && <p className="text-center text-destructive py-10">{err}</p>}

        {!loading && !err && rows.length === 0 && (
          <div className="card-soft p-10 text-center text-muted-foreground">
            Henüz yeterli maç yok. İlk sırayı sen kap!
          </div>
        )}

        {!loading && !err && rows.length > 0 && (
          <div className="card-soft overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 text-left">#</th>
                  <th className="px-3 py-3 text-left">Oyuncu</th>
                  <th className="px-3 py-3 text-right">Oyun</th>
                  <th className="px-3 py-3 text-right">Galibiyet</th>
                  <th className="px-3 py-3 text-right">Oran</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={row.id} className="border-t border-border/50">
                    <td className="px-3 py-3 font-bold text-muted-foreground">{index + 1}</td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-indigo-600 flex items-center justify-center text-xs font-black">
                          {row.display_name?.[0]?.toUpperCase() ?? "?"}
                        </div>
                        <span className="font-medium">{row.display_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right">{row.games}</td>
                    <td className="px-3 py-3 text-right font-semibold text-emerald-400">
                      {row.wins}
                    </td>
                    <td className="px-3 py-3 text-right">%{row.win_rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
            ← Ana sayfa
          </Link>
        </div>
      </div>
    </main>
  );
}
