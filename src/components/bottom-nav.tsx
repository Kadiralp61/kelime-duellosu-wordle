import { Link, useRouterState } from "@tanstack/react-router";
import { Gamepad2, User, ShoppingBag, BookOpen } from "lucide-react";
import { useStoryPlaying } from "@/lib/game-chrome";

const items = [
  { to: "/", label: "Oyna", icon: Gamepad2, exact: true },
  { to: "/magaza", label: "Mağaza", icon: ShoppingBag, exact: true },
  { to: "/kilavuz", label: "Kılavuz", icon: BookOpen, exact: true },
  { to: "/profile", label: "Profil", icon: User, exact: true },
] as const;

function isGameRoute(pathname: string) {
  return (
    pathname === "/daily" ||
    pathname === "/solo" ||
    pathname === "/maraton" ||
    pathname.startsWith("/room/")
  );
}

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const storyPlaying = useStoryPlaying();
  if (isGameRoute(pathname) || storyPlaying) return null;

  return (
    <div className="md:hidden fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none">
      <nav className="pointer-events-auto mx-auto max-w-md rounded-[28px] border border-white/12 bg-[#25202E]/95 backdrop-blur-xl shadow-[0_18px_50px_rgba(0,0,0,0.45)] p-1.5">
        <div className="grid grid-cols-4 gap-1">
          {items.map((item) => {
            const active = item.exact
              ? pathname === item.to
              : pathname === item.to || pathname.startsWith(`${item.to}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                data-tour={item.to === "/profile" ? "nav-profile" : undefined}
                className={`flex flex-col items-center justify-center gap-1 rounded-[22px] py-2.5 text-[11px] font-bold transition ${
                  active
                    ? "bg-[#F5B027] text-[#15111C]! shadow-[0_8px_20px_rgba(245,176,39,0.28)]"
                    : "text-[#B8B2C6] hover:text-white"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "text-[#18141E]" : "text-[#D7D2E2]"}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
