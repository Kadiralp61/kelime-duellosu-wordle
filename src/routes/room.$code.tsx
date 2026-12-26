import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import { AvatarFrame } from "@/components/avatar-frame";
import {
  claimTimeout as claimTimeoutFn,
  getRoomState,
  joinRoom as joinRoomFn,
  leaveRoom as leaveRoomFn,
  requestRematch as requestRematchFn,
  submitGuess as submitGuessFn,
  submitWord as submitWordFn,
  type GuessView,
  type RoomState,
  type RoomView,
} from "@/lib/room.functions";
import {
  MAX_GUESSES,
  WORD_LEN,
  isTurkishWord,
  isValidWord,
  letters,
  parseResult,
  trUpper,
  type LetterResult,
} from "@/lib/game";
import { describeError } from "@/lib/messages";
import { ConfettiBurst } from "@/components/confetti-burst";

export const Route = createFileRoute("/room/$code")({
  head: () => ({
    meta: [{ name: "robots", content: "noindex" }],
  }),
  component: RoomPage,
});

function RoomPage() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const fetchState = useServerFn(getRoomState);
  const claimTimeout = useServerFn(claimTimeoutFn);
  const joinRoomCall = useServerFn(joinRoomFn);
  const leaveRoomCall = useServerFn(leaveRoomFn);

  const [state, setState] = useState<RoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [joining, setJoining] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [clockSkew, setClockSkew] = useState(0);

  const claimedRef = useRef("");

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    let mounted = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;

    async function tick() {
      if (inFlight) return;
      inFlight = true;
      try {
        const res = await fetchState({ data: { code } });
        if (!mounted) return;
        setState(res);
        setClockSkew(Date.parse(res.serverNow) - Date.now());
        setError(null);

        // Rakip süresi dolduysa ve sıra bana geçecekse zaman aşımını talep et.
        if (
          res.room &&
          res.room.status === "playing" &&
          res.me !== 0 &&
          res.room.turn !== res.me &&
          res.room.turn_deadline &&
          Date.parse(res.room.turn_deadline) <= Date.parse(res.serverNow)
        ) {
          const key = `${res.room.id}:${res.room.match_no}:${res.room.turn}:${res.room.turn_deadline}`;
          if (claimedRef.current !== key) {
            claimedRef.current = key;
            void claimTimeout({ data: { roomId: res.room.id } }).catch(() => {});
          }
        }
      } catch (e) {
        if (mounted && !state) setError(describeError(e));
      } finally {
        inFlight = false;
        if (mounted) timer = setTimeout(tick, 1500);
      }
    }

    void tick();
    return () => {
      mounted = false;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, fetchState, claimTimeout, nonce]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* pano erişimi yoksa yoksay */
    }
  }

  async function doJoin() {
    setJoining(true);
    setError(null);
    try {
      await joinRoomCall({ data: { code } });
      refresh();
    } catch (e) {
      setError(describeError(e));
    } finally {
      setJoining(false);
    }
  }

  if (error && !state) {
    return (
      <main className="min-h-full flex items-center justify-center p-4">
        <div className="card-soft p-8 text-center max-w-sm">
          <h1 className="text-xl font-bold">Bir sorun oluştu</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <Link to="/" className="mt-5 inline-block text-primary underline">
            Ana sayfaya dön
          </Link>
        </div>
      </main>
    );
  }

  if (!state) {
    return (
      <main className="min-h-full flex items-center justify-center">
        <span className="text-muted-foreground">Yükleniyor…</span>
      </main>
    );
  }

  if (!state.room) {
    return (
      <main className="min-h-full flex items-center justify-center p-4">
        <div className="card-soft p-8 text-center max-w-sm">
          <h1 className="text-xl font-bold">Oda bulunamadı</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Kodu kontrol et ya da yeni bir oda kur.
          </p>
          <Link to="/" className="mt-5 inline-block text-primary underline">
            Ana sayfaya dön
          </Link>
        </div>
      </main>
    );
  }

  const room = state.room;
  const me = state.me;

  if (state.requiresAuth) {
    return <AuthGate code={code} />;
  }

  if (me === 0) {
    const canJoin = room.status === "waiting";
    return (
      <main className="min-h-full flex items-center justify-center p-4">
        <div className="card-soft p-8 text-center max-w-sm">
          <div className="text-4xl">🎟️</div>
          <h1 className="mt-3 text-xl font-bold">
            {canJoin ? "Bu odaya katıl" : "Bu odada oyuncu değilsin"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {canJoin
              ? "Oda kodu paylaşıldı. Katılıp gizli kelimeni seç."
              : "Oyun başlamış ya da oda dolu. Kendi odanı kurabilirsin."}
          </p>
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
          <div className="mt-5 flex flex-col gap-2">
            {canJoin && (
              <button
                onClick={doJoin}
                disabled={joining}
                className="h-11 px-5 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition disabled:opacity-60"
              >
                {joining ? "Katılınıyor…" : "Odaya Katıl"}
              </button>
            )}
            <Link to="/" className="text-primary underline text-sm">
              Ana sayfa
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/room/${code}` : "";

  async function exitRoom() {
    try {
      await leaveRoomCall({ data: { roomId: room.id } });
    } catch {
      /* ayrılma başarısız olsa da ana sayfaya dön */
    }
    navigate({ to: "/" });
  }

  return (
    <main className="h-full min-h-0 overflow-y-auto px-4 py-6 pt-6 sm:pt-8">
      <header className="max-w-5xl mx-auto flex items-center justify-between mb-6">
        <button onClick={exitRoom} className="text-sm text-muted-foreground hover:text-foreground">
          ← Çık
        </button>
        <div className="text-center">
          <div className="text-xs uppercase tracking-widest text-muted-foreground">Oda Kodu</div>
          <button
            onClick={copyCode}
            className="font-bold text-lg tracking-[0.3em] text-primary"
            title="Kodu kopyala"
          >
            {code} {copied ? "✓" : "⧉"}
          </button>
        </div>
        <div className="w-10" />
      </header>

      {room.status === "waiting" && <WaitingView room={room} shareUrl={shareUrl} me={me} />}
      {room.status === "setting" && <SettingView room={room} me={me} onRefresh={refresh} />}
      {(room.status === "playing" || room.status === "finished") && (
        <PlayView
          room={room}
          guesses={state.guesses}
          revealed={state.revealed}
          me={me}
          clockSkew={clockSkew}
          onRefresh={refresh}
          onExit={() => navigate({ to: "/" })}
        />
      )}
      {room.status === "abandoned" && (
        <div className="max-w-md mx-auto card-soft p-8 text-center">
          <h2 className="text-xl font-bold">Oda kapandı</h2>
          <p className="mt-2 text-sm text-muted-foreground">Bu oyun sonlandırıldı.</p>
          <Link to="/" className="mt-5 inline-block text-primary underline">
            Yeni oda kur
          </Link>
        </div>
      )}
    </main>
  );
}

function AuthGate({ code }: { code: string }) {
  return (
    <main className="min-h-full flex items-center justify-center p-4">
      <div className="card-soft p-8 text-center max-w-sm">
        <div className="text-4xl">🔐</div>
        <h1 className="mt-3 text-xl font-bold">Giriş yapmalısın</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Düelloya katılmak için hesabına giriş yap. Oda kodu:{" "}
          <span className="font-semibold text-foreground tracking-widest">{code}</span>
        </p>
        <Link
          to="/profile"
          search={{ redirect: `/room/${code}` }}
          className="mt-5 inline-flex h-11 items-center justify-center px-5 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition"
        >
          Giriş / Kayıt
        </Link>
      </div>
    </main>
  );
}

function WaitingView({ room, shareUrl, me }: { room: RoomView; shareUrl: string; me: 1 | 2 }) {
  return (
    <div className="max-w-md mx-auto card-soft p-8 text-center animate-fade-in">
      <div className="text-4xl">⏳</div>
      <h2 className="mt-2 text-2xl font-bold">Rakip bekleniyor…</h2>
      <p className="text-sm text-muted-foreground mt-2">
        Bu kodu ya da bağlantıyı rakibine gönder.
      </p>
      <div className="mt-4 p-3 rounded-lg bg-secondary text-sm break-all">{shareUrl}</div>
      <p className="text-xs text-muted-foreground mt-4">
        {me === 1 ? `${room.player1_name} olarak bekliyorsun.` : "Odaya bağlandın."}
      </p>
    </div>
  );
}

function SettingView({
  room,
  me,
  onRefresh,
}: {
  room: RoomView;
  me: 1 | 2;
  onRefresh: () => void;
}) {
  const submitWord = useServerFn(submitWordFn);
  const [word, setWord] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const mySubmitted = me === 1 ? room.player1_word_set : me === 2 ? room.player2_word_set : false;
  const theirSubmitted =
    me === 1 ? room.player2_word_set : me === 2 ? room.player1_word_set : false;

  async function submit() {
    setErr(null);
    const w = trUpper(word.trim());
    if (!isValidWord(w)) return setErr("5 harfli Türkçe bir kelime gir.");
    if (!(await isTurkishWord(w))) return setErr("Bu kelime Türkçe sözlükte yok.");
    setSaving(true);
    try {
      await submitWord({ data: { roomId: room.id, word: w } });
      onRefresh();
    } catch (e) {
      setErr(describeError(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-md mx-auto card-soft p-8 animate-fade-in">
      <div className="text-center mb-6">
        <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F5B027]/30 bg-[#F5B027]/10">
          <Lock className="h-6 w-6 text-[#F5B027]" />
        </div>
        <h2 className="mt-2 text-2xl font-bold">Gizli Kelime</h2>
        <p className="text-sm text-muted-foreground mt-2">
          Rakibinin tahmin etmesi için 5 harfli Türkçe bir kelime seç.
        </p>
      </div>

      {mySubmitted ? (
        <div className="text-center py-6">
          <div className="text-3xl">🔒</div>
          <p className="mt-3 font-medium">Kelimen kilitlendi.</p>
          <p className="text-sm text-muted-foreground mt-1">
            {theirSubmitted ? "Düello başlıyor…" : "Rakibin kelimeyi seçiyor…"}
          </p>
        </div>
      ) : (
        <>
          <input
            autoFocus
            value={word}
            onChange={(e) => setWord(trUpper(e.target.value).slice(0, WORD_LEN))}
            maxLength={WORD_LEN}
            className="w-full h-14 px-4 rounded-xl bg-input text-center font-display font-bold text-2xl tracking-[0.4em] uppercase outline-none focus:ring-2 focus:ring-ring"
            placeholder="•••••"
          />
          <button
            onClick={submit}
            disabled={saving}
            className="mt-4 w-full h-12 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition disabled:opacity-60"
          >
            {saving ? "Kaydediliyor…" : "Kelimeyi Kilitle"}
          </button>
          {err && <p className="mt-3 text-sm text-destructive text-center">{err}</p>}
          <p className="text-xs text-muted-foreground text-center mt-3">
            İki oyuncu da onayladığında düello başlar.
          </p>
        </>
      )}

      <div className="mt-6 flex justify-between text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <AvatarFrame
            src={room.player1_avatar}
            name={room.player1_name ?? "Oyuncu 1"}
            level={room.player1_level}
            size="xs"
          />
          {room.player1_name ?? "Oyuncu 1"} {room.player1_word_set ? "✅" : "…"}
        </span>
        <span className="inline-flex items-center gap-2">
          <AvatarFrame
            src={room.player2_avatar}
            name={room.player2_name ?? "Oyuncu 2"}
            level={room.player2_level}
            size="xs"
          />
          {room.player2_name ?? "Oyuncu 2"} {room.player2_word_set ? "✅" : "…"}
        </span>
      </div>
    </div>
  );
}

function PlayView({
  room,
  guesses,
  revealed,
  me,
  clockSkew,
  onRefresh,
  onExit,
}: {
  room: RoomView;
  guesses: GuessView[];
  revealed: RoomState["revealed"];
  me: 1 | 2;
  clockSkew: number;
  onRefresh: () => void;
  onExit: () => void;
}) {
  const submitGuess = useServerFn(submitGuessFn);
  const myGuesses = guesses.filter((g) => g.player_num === me);
  const oppGuesses = guesses.filter((g) => g.player_num !== me);

  const finished = room.status === "finished";
  const isMyTurn = room.status === "playing" && room.turn === me;

  const [current, setCurrent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [guessErr, setGuessErr] = useState<string | null>(null);
  const [flipRow, setFlipRow] = useState<number | null>(null);

  useEffect(() => {
    if (!isMyTurn) setCurrent("");
  }, [isMyTurn]);

  const submit = useCallback(async () => {
    const guess = trUpper(current);
    if (!isValidWord(guess)) return;
    if (!(await isTurkishWord(guess))) {
      setGuessErr("Bu kelime Türkçe sözlükte yok.");
      return;
    }
    setGuessErr(null);
    setSubmitting(true);
    try {
      await submitGuess({ data: { roomId: room.id, guess } });
      setFlipRow(myGuesses.length);
      setCurrent("");
      onRefresh();
    } catch (e) {
      setGuessErr(describeError(e));
    } finally {
      setSubmitting(false);
    }
  }, [current, myGuesses.length, room.id, submitGuess, onRefresh]);

  const onKey = useCallback(
    (k: string) => {
      if (!isMyTurn || submitting || finished) return;
      if (k === "ENTER") {
        void submit();
        return;
      }
      if (k === "BACK") {
        setCurrent((c) => letters(c).slice(0, -1).join(""));
        return;
      }
      setCurrent((c) => (letters(c).length >= WORD_LEN ? c : c + k));
    },
    [isMyTurn, submitting, finished, submit],
  );

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if (e.key === "Enter") onKey("ENTER");
      else if (e.key === "Backspace") onKey("BACK");
      else if (e.key.length === 1) {
        const up = trUpper(e.key);
        if (/^[A-ZÇĞİÖŞÜ]$/.test(up)) onKey(up);
      }
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onKey]);

  const keyState = useMemo(() => {
    const state: Record<string, LetterResult> = {};
    for (const g of myGuesses) {
      const r = parseResult(g.result);
      const ls = letters(g.guess);
      ls.forEach((ch, i) => {
        const prev = state[ch];
        const cur = r[i];
        if (prev === "correct") return;
        if (prev === "present" && cur === "absent") return;
        state[ch] = cur;
      });
    }
    return state;
  }, [myGuesses]);

  const oppName = me === 1 ? (room.player2_name ?? "Rakip") : (room.player1_name ?? "Rakip");

  return (
    <div className="max-w-5xl mx-auto">
      <div className="text-center mb-4">
        <StatusBanner room={room} me={me} />
        {room.status === "playing" && (
          <TurnTimer
            deadline={room.turn_deadline}
            skew={clockSkew}
            active={isMyTurn}
            opponentName={oppName}
          />
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Board
          title="Senin tahminlerin"
          rows={myGuesses}
          current={isMyTurn ? current : ""}
          maxRows={MAX_GUESSES}
          flipRow={flipRow}
          highlight
        />
        <Board
          title={`${oppName} tahminleri`}
          rows={oppGuesses}
          current=""
          maxRows={MAX_GUESSES}
          flipRow={null}
        />
      </div>

      {!finished && (
        <div className="mt-6">
          {guessErr && <div className="mb-3 text-center text-sm text-destructive">{guessErr}</div>}
          <Keyboard onKey={onKey} keyState={keyState} disabled={!isMyTurn || submitting} />
        </div>
      )}

      {finished && (
        <EndCard
          key={`${room.match_no}-${room.status}-${room.closed_reason ?? ""}`}
          room={room}
          revealed={revealed}
          me={me}
          onRefresh={onRefresh}
          onExit={onExit}
        />
      )}
    </div>
  );
}

function TurnTimer({
  deadline,
  skew,
  active,
  opponentName,
}: {
  deadline: string | null;
  skew: number;
  active: boolean;
  opponentName: string;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const remainingMs = deadline ? Date.parse(deadline) - (now + skew) : 0;
  const seconds = Math.max(0, Math.ceil(remainingMs / 1000));

  if (!deadline) return null;

  return (
    <div className="mt-1 text-sm text-muted-foreground">
      {active ? (
        <span className={seconds <= 15 ? "text-destructive font-semibold" : "font-medium"}>
          ⏱️ {seconds} sn içinde tahmin et
        </span>
      ) : (
        <span>
          ⏱️ {opponentName} için {seconds} sn
        </span>
      )}
    </div>
  );
}

function StatusBanner({ room, me }: { room: RoomView; me: 1 | 2 }) {
  if (room.status === "finished") {
    if (room.winner === "draw") return <h2 className="text-2xl font-bold">Berabere 🤝</h2>;
    const winNum = Number(room.winner);
    const iWon = winNum === me;
    const name = winNum === 1 ? room.player1_name : room.player2_name;
    return <h2 className="text-2xl font-bold">{iWon ? "Kazandın 🏆" : `${name} kazandı`}</h2>;
  }
  if (room.closed_reason === "left") {
    return <h2 className="text-lg text-muted-foreground">Rakip odadan ayrıldı</h2>;
  }
  if (room.turn === me) {
    return <h2 className="text-2xl font-bold text-primary animate-fade-in">Sıra sende ✨</h2>;
  }
  const oppName = me === 1 ? room.player2_name : room.player1_name;
  return <h2 className="text-lg text-muted-foreground">{oppName ?? "Rakip"} tahmin ediyor…</h2>;
}

function Board({
  title,
  rows,
  current,
  maxRows,
  flipRow,
  highlight,
}: {
  title: string;
  rows: GuessView[];
  current: string;
  maxRows: number;
  flipRow: number | null;
  highlight?: boolean;
}) {
  const gridRows = Array.from({ length: maxRows }, (_, i) => i);
  return (
    <section className={`card-soft p-5 ${highlight ? "ring-2 ring-primary/30" : ""}`}>
      <h3 className="text-sm font-semibold text-center mb-4 text-muted-foreground">{title}</h3>
      <div className="flex flex-col items-center gap-2">
        {gridRows.map((rIdx) => {
          const g = rows[rIdx];
          const chars = g ? letters(g.guess) : rIdx === rows.length ? letters(current) : [];
          const result = g ? parseResult(g.result) : null;
          return (
            <div key={rIdx} className="flex gap-2">
              {Array.from({ length: WORD_LEN }, (_, i) => {
                const ch = chars[i] ?? "";
                let cls = "tile";
                if (result) {
                  cls += ` tile-${result[i]} ${flipRow === rIdx ? "tile-flip" : ""}`;
                } else if (ch) {
                  cls += " tile-filled";
                }
                return (
                  <div
                    key={i}
                    className={cls}
                    style={result ? { animationDelay: `${i * 120}ms` } : undefined}
                  >
                    {ch}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}

const ROW1 = "ERTYUIOPĞÜ".split("");
const ROW2 = "ASDFGHJKLŞİ".split("");
const ROW3 = "ZCVBNMÖÇ".split("");

function Keyboard({
  onKey,
  keyState,
  disabled,
}: {
  onKey: (k: string) => void;
  keyState: Record<string, LetterResult>;
  disabled: boolean;
}) {
  function keyClass(k: string) {
    const s = keyState[k];
    return `key ${s ? `key-${s}` : ""} ${disabled ? "opacity-60" : ""}`;
  }
  return (
    <div className="max-w-2xl mx-auto flex flex-col items-stretch gap-1.5 select-none px-1">
      <div className="flex gap-1 justify-center">
        {ROW1.map((k) => (
          <button key={k} className={keyClass(k)} onClick={() => onKey(k)} disabled={disabled}>
            {k}
          </button>
        ))}
      </div>
      <div className="flex gap-1 justify-center">
        {ROW2.map((k) => (
          <button key={k} className={keyClass(k)} onClick={() => onKey(k)} disabled={disabled}>
            {k}
          </button>
        ))}
      </div>
      <div className="flex gap-1 justify-center">
        <button
          className="key"
          style={{ flex: "1.6 1 0", minWidth: "3.25rem" }}
          onClick={() => onKey("ENTER")}
          disabled={disabled}
        >
          ENTER
        </button>
        {ROW3.map((k) => (
          <button key={k} className={keyClass(k)} onClick={() => onKey(k)} disabled={disabled}>
            {k}
          </button>
        ))}
        <button
          className="key"
          style={{ flex: "1.3 1 0", minWidth: "2.5rem" }}
          onClick={() => onKey("BACK")}
          disabled={disabled}
        >
          ⌫
        </button>
      </div>
    </div>
  );
}

function EndCard({
  room,
  revealed,
  me,
  onRefresh,
  onExit,
}: {
  room: RoomView;
  revealed: RoomState["revealed"];
  me: 1 | 2;
  onRefresh: () => void;
  onExit: () => void;
}) {
  const rematch = useServerFn(requestRematchFn);
  const leave = useServerFn(leaveRoomFn);
  const [requesting, setRequesting] = useState(false);
  const [left, setLeft] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const myRematch = me === 1 ? room.rematch_p1 : room.rematch_p2;
  const oppRematch = me === 1 ? room.rematch_p2 : room.rematch_p1;
  const opponentLeft = room.closed_reason === "left";
  const iWon = room.winner === String(me);

  async function doRematch() {
    setMsg(null);
    setRequesting(true);
    try {
      await rematch({ data: { roomId: room.id } });
      onRefresh();
    } catch (e) {
      setMsg(describeError(e));
    } finally {
      setRequesting(false);
    }
  }

  async function doLeave() {
    if (left) return;
    setLeft(true);
    try {
      await leave({ data: { roomId: room.id } });
    } catch {
      /* yine de çık */
    }
    onExit();
  }

  const winnerNum = room.winner === "1" ? 1 : room.winner === "2" ? 2 : null;
  return (
    <div className="mt-8 card-soft p-6 max-w-md mx-auto text-center animate-fade-in relative overflow-hidden">
      <ConfettiBurst show={me === winnerNum} />
      <div className="text-3xl mb-2">{room.winner === "draw" ? "🤝" : iWon ? "🏆" : "🎯"}</div>

      <div className="text-sm text-muted-foreground">Gizli kelimeler:</div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div className="p-3 rounded-xl bg-secondary">
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <AvatarFrame src={room.player1_avatar} name={room.player1_name ?? "Oyuncu 1"} level={room.player1_level} size="xs" />
            <span className="truncate">{room.player1_name ?? "Oyuncu 1"}</span>
          </div>
          <div className="font-display font-bold tracking-[0.25em] text-lg">
            {revealed?.player1_word ?? "?????"}
          </div>
        </div>
        <div className="p-3 rounded-xl bg-secondary">
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <AvatarFrame src={room.player2_avatar} name={room.player2_name ?? "Oyuncu 2"} level={room.player2_level} size="xs" />
            <span className="truncate">{room.player2_name ?? "Oyuncu 2"}</span>
          </div>
          <div className="font-display font-bold tracking-[0.25em] text-lg">
            {revealed?.player2_word ?? "?????"}
          </div>
        </div>
      </div>

      {opponentLeft && (
        <p className="mt-4 text-sm text-destructive">
          Rakip odadan ayrıldı, yeni maç başlatılamaz.
        </p>
      )}
      {msg && <p className="mt-3 text-sm text-destructive">{msg}</p>}

      <div className="mt-5 flex gap-3 justify-center">
        <button
          onClick={doRematch}
          disabled={requesting || myRematch || opponentLeft}
          className="h-11 px-5 rounded-xl bg-primary text-primary-foreground font-semibold hover:opacity-90 transition disabled:opacity-60"
        >
          {myRematch ? "Onayın alındı ✓" : requesting ? "Gönderiliyor…" : "Yeniden Oyna"}
        </button>
        <button
          onClick={doLeave}
          disabled={left}
          className="h-11 px-5 rounded-xl bg-secondary text-secondary-foreground font-semibold hover:opacity-90 transition disabled:opacity-60"
        >
          Çık
        </button>
      </div>

      {myRematch && !oppRematch && !opponentLeft && (
        <p className="mt-3 text-xs text-muted-foreground">Rakibin onayı bekleniyor…</p>
      )}
    </div>
  );
}
