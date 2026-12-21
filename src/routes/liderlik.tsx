import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, Crown, Flame, Medal, Swords, Trophy, type LucideIcon } from "lucide-react";
import {
  getLeaderboard,
  type DailyLeaderboardRow,
  type DuelLeaderboardRow,
  type LeaderboardPayload,
  type MarathonLeaderboardRow,
  type WeeklyChampionRow,
} from "@/lib/leaderboard.functions";
import { describeError } from "@/lib/messages";
import { pageTitle, BRAND, canonicalLink } from "@/config/brand";

export const Route = createFileRoute("/liderlik")({
  head: () => ({
    meta: [
      { title: pageTitle("Liderlik Tablosu") },
      {
        name: "description",
        content: `${BRAND.name} liderlik tablosu: düello, günlük ve maraton modlarında en iyi oyuncular.`,
      },
      { property: "og:title", content: pageTitle("Liderlik Tablosu") },
    ],
    links: [canonicalLink("/liderlik")],
  }),
  component: LeaderboardPage,
});

type Mode = "duel" | "daily" | "marathon";
type Period = "weekly" | "all";

function formatDay(day: string): string {
  const [y, m, d] = day.split("-");
  if (!y || !m || !d) return day;
  return `${d}.${m}.${y}`;
}

function formatShort(day: string): string {
  const [, m, d] = day.split("-");
  if (!m || !d) return day;
  return `${d}.${m}`;
}

function RankMedal({ rank }: { rank: number }) {
  const tone = rank === 1 ? "text-[#F5B027]!" : rank === 2 ? "text-slate-300!" : "text-amber-600!";
  return <Medal aria-label={`${rank}. sıra`} className={`h-4 w-4 ${tone}`} />;
}

const MODE_TABS: Array<{ value: Mode; label: string; Icon: LucideIcon; iconClass: string }> = [
  { value: "daily", label: "Günlük", Icon: CalendarDays, iconClass: "text-[#A68DF0]!" },
  { value: "duel", label: "Düello", Icon: Swords, iconClass: "text-[#A68DF0]!" },
  { value: "marathon", label: "Maraton", Icon: Flame, iconClass: "text-amber-400!" },
];

function rewardText(mode: "duel" | "daily", rank: number): string {
  const gold = rank === 1 ? 100 : rank === 2 ? 60 : 30;
  if (mode === "daily") {
    const shields = rank === 1 ? 3 : rank === 2 ? 2 : 1;
    return `${gold} altın + ${shields} kalkan`;
  }
  return `${gold} altın`;
}

function LeaderboardPage() {
  const fetchBoard = useServerFn(getLeaderboard);
  const [mode, setMode] = useState<Mode>("daily");
  const [period, setPeriod] = useState<Period>("weekly");
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void fetchBoard()
      .then((res) => {
        if (!mounted) return;
        setData(res);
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

  const rows = useMemo(() => {
    if (!data) return [] as Array<DuelLeaderboardRow | DailyLeaderboardRow | MarathonLeaderboardRow>;
    if (mode === "duel") return period === "weekly" ? data.duelWeekly : data.duel;
    if (mode === "daily") return period === "weekly" ? data.dailyWeekly : data.daily;
    return period === "weekly" ? data.marathonWeekly : data.marathon;
  }, [data, mode, period]);

  const championWeeks = useMemo(() => {
    const groups = new Map<string, WeeklyChampionRow[]>();
    for (const row of data?.champions ?? []) {
      const list = groups.get(row.week_start) ?? [];
      list.push(row);
      groups.set(row.week_start, list);
    }
    return [...groups.entries()];
  }, [data?.champions]);

  const isWeekly = period === "weekly";

  return (
    <main className="min-h-screen px-4 py-10 pt-20 sm:pt-24">
      <div className="mx-auto max-w-3xl">
        <div className="text-center mb-6">
          <h1 className="inline-flex items-center justify-center gap-1.5 text-3xl sm:text-4xl font-bold">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#F5B027]/30 bg-[#F5B027]/10">
              <Trophy className="h-6 w-6 text-[#F5B027]!" />
            </span>
            Liderlik Tablosu
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Haftalık yarış her pazartesi sıfırlanır; düello ve günlük ödülleri hafta kapanınca dağıtılır.
          </p>
        </div>

        <div className="flex bg-secondary p-1 rounded-xl mb-3 max-w-md mx-auto">
          {MODE_TABS.map(({ value, label, Icon, iconClass }) => (
            <button
              key={value}
              onClick={() => setMode(value)}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 py-2 text-xs sm:text-sm font-bold rounded-lg transition ${
                mode === value
                  ? "bg-card text-foreground shadow"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className={`h-4 w-4 ${iconClass}`} />
              {label}
            </button>
          ))}
        </div>

        <div className="flex bg-secondary/60 p-1 rounded-xl mb-3 max-w-sm mx-auto">
          <button
            onClick={() => setPeriod("weekly")}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition ${
              isWeekly ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Bu hafta
          </button>
          <button
            onClick={() => setPeriod("all")}
            className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition ${
              !isWeekly ? "bg-card text-foreground shadow" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Tüm zamanlar
          </button>
        </div>

        {isWeekly && data && (
          <p className="mb-3 text-center text-xs text-muted-foreground">
            {formatDay(data.weekStart)} – {formatShort(data.weekEnd)} ·{" "}
            {mode === "daily"
              ? "en az 3 gün katılım gerekir"
              : mode === "duel"
                ? "en az 2 maç katılım gerekir"
                : "en yüksek aşamaya göre sıralanır"}
          </p>
        )}

        {loading && <p className="text-center text-muted-foreground py-10">Yükleniyor…</p>}
        {err && <p className="text-center text-destructive py-10">{err}</p>}

        {!loading && !err && rows.length === 0 && (
          <div className="card-soft p-10 text-center text-muted-foreground">
            {isWeekly ? "Bu hafta henüz sıralama oluşmadı. İlk sırayı sen kap!" : "Henüz yeterli veri yok. İlk sırayı sen kap!"}
          </div>
        )}

        {!loading && !err && rows.length > 0 && mode !== "marathon" && (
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
                {(rows as Array<DuelLeaderboardRow | DailyLeaderboardRow>).map((row, index) => (
                  <tr key={row.id} className="border-t border-border/50">
                    <td className="px-3 py-3 font-bold text-muted-foreground">
                      {index < 3 && isWeekly ? (
                        <span className="inline-flex items-center gap-1.5">
                          <RankMedal rank={index + 1} />
                        </span>
                      ) : (
                        index + 1
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-tr from-[#F5B027] to-[#A68DF0] text-[#18141E] flex items-center justify-center text-xs font-black shrink-0">
                          {row.avatar_url ? (
                            <img src={row.avatar_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            (row.display_name?.[0]?.toUpperCase() ?? "?")
                          )}
                        </div>
                        <span className="font-medium">{row.display_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right">{row.games}</td>
                    <td className="px-3 py-3 text-right font-semibold text-[#8FE0B0]">{row.wins}</td>
                    <td className="px-3 py-3 text-right">%{row.win_rate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !err && rows.length > 0 && mode === "marathon" && (
          <div className="card-soft overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 text-left">#</th>
                  <th className="px-3 py-3 text-left">Oyuncu</th>
                  <th className="px-3 py-3 text-right">En iyi</th>
                  <th className="px-3 py-3 text-right">Koşu</th>
                  <th className="px-3 py-3 text-right">Top. aşama</th>
                </tr>
              </thead>
              <tbody>
                {(rows as MarathonLeaderboardRow[]).map((row, index) => (
                  <tr key={row.id} className="border-t border-border/50">
                    <td className="px-3 py-3 font-bold text-muted-foreground">
                      {index < 3 && isWeekly ? (
                        <span className="inline-flex items-center gap-1.5">
                          <RankMedal rank={index + 1} />
                        </span>
                      ) : (
                        index + 1
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-tr from-[#F5B027] to-[#A68DF0] text-[#18141E] flex items-center justify-center text-xs font-black shrink-0">
                          {row.avatar_url ? (
                            <img src={row.avatar_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            (row.display_name?.[0]?.toUpperCase() ?? "?")
                          )}
                        </div>
                        <span className="font-medium">{row.display_name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-[#F5B027]">{row.best_stage} aşama</td>
                    <td className="px-3 py-3 text-right">{row.runs}</td>
                    <td className="px-3 py-3 text-right">{row.total_stages}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {isWeekly && mode !== "marathon" && (
          <div className="mt-4 card-soft p-4">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold mb-2">
              <Trophy className="h-4 w-4 text-[#F5B027]!" />
              Bu haftanın ödülleri
            </h2>
            <ul className="space-y-1 text-xs text-muted-foreground">
              {[1, 2, 3].map((rank) => (
                <li key={rank}>
                  <span className="inline-flex items-center gap-1.5">
                    <RankMedal rank={rank} />
                    {rank}. sıra:{" "}
                    <span className="font-medium text-foreground">{rewardText(mode as "duel" | "daily", rank)}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Eşitlikte sırasıyla galibiyet, kazanma oranı ve oyun sayısı belirleyici olur.
              {mode === "daily" && " Kalkanlar günlük seriyi bir kez korur."}
            </p>
          </div>
        )}

        {isWeekly && mode === "marathon" && (
          <div className="mt-4 card-soft p-4">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold mb-2">
              <Flame className="h-4 w-4 text-amber-400!" />
              Maraton notu
            </h2>
            <p className="text-xs text-muted-foreground">
              Maraton liderliği en yüksek aşamaya göre sıralanır. Ödül: her koşuda geçtiğin aşama başına altın
              (1-3: 3, 4+: 5). Günde en fazla 15 koşu ödül verir; sonrası pratik sayılır.
            </p>
          </div>
        )}

        {championWeeks.length > 0 && (
          <div className="mt-8">
            <h2 className="inline-flex items-center gap-1.5 text-lg font-bold mb-3">
              <Crown className="h-4 w-4 text-[#F5B027]!" />
              Geçen haftaların şampiyonları
            </h2>
            <div className="space-y-3">
              {championWeeks.map(([week, awards]) => (
                <div key={week} className="card-soft p-4">
                  <p className="text-xs text-muted-foreground mb-2">{formatDay(week)} haftası</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(["daily", "duel"] as const).map((awardMode) => {
                      const list = awards.filter((a) => a.mode === awardMode).sort((a, b) => a.rank - b.rank);
                      if (list.length === 0) return null;
                      return (
                        <div key={awardMode}>
                          <p className="inline-flex items-center gap-1.5 text-xs font-bold mb-1">
                            {awardMode === "daily" ? (
                              <CalendarDays className="h-4 w-4 text-[#A68DF0]!" />
                            ) : (
                              <Swords className="h-4 w-4 text-[#A68DF0]!" />
                            )}
                            {awardMode === "daily" ? "Günlük" : "Düello"}
                          </p>
                          <ul className="space-y-1">
                            {list.map((a) => (
                              <li key={`${week}-${awardMode}-${a.rank}`} className="flex items-center justify-between gap-2 text-xs">
                                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                                  {a.rank <= 3 ? <RankMedal rank={a.rank} /> : `${a.rank}.`}
                                  {a.display_name}
                                </span>
                                <span className="shrink-0 text-muted-foreground">
                                  {a.gold_reward > 0 && `+${a.gold_reward} altın`}
                                  {a.shield_reward > 0 && ` · +${a.shield_reward} kalkan`}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 text-center">
          <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">← Ana sayfa</Link>
        </div>
      </div>
    </main>
  );
}
