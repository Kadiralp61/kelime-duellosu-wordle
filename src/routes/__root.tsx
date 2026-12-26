import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { SiteHeader } from "../components/site-header";
import { SiteFooter } from "../components/site-footer";
import { BottomNav } from "../components/bottom-nav";
import { AmbientBackground } from "../components/ambient-background";
import { RoyalScene } from "../components/royal-scene";
import { BRAND, pageTitle, siteUrl } from "../config/brand";
import { useUiSound } from "../hooks/use-ui-sound";
import { useStoryPlaying } from "@/lib/game-chrome";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Sayfa bulunamadı</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Aradığın sayfa mevcut değil veya taşınmış olabilir.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition hover:brightness-105"
          >
            Ana sayfaya dön
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    // Hata, tarayıcı konsolunda ve sunucu loglarında görünür.
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Sayfa yüklenemedi</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Bir şeyler ters gitti. Yeniden denemeyi veya ana sayfaya dönmeyi deneyebilirsin.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition hover:brightness-105"
          >
            Yeniden dene
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-foreground transition hover:bg-white/10"
          >
            Ana sayfaya dön
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: pageTitle("Türkçe Kelime Oyunu") },
      { name: "description", content: BRAND.description },
      { name: "application-name", content: BRAND.name },
      { name: "apple-mobile-web-app-title", content: BRAND.name },
      { property: "og:site_name", content: BRAND.name },
      { property: "og:title", content: pageTitle("Türkçe Kelime Oyunu") },
      { property: "og:description", content: BRAND.description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: siteUrl("/") },
      { property: "og:locale", content: BRAND.locale },
      { property: "og:image", content: siteUrl("/logo.png") },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: pageTitle("Türkçe Kelime Oyunu") },
      { name: "twitter:description", content: BRAND.description },
      { name: "twitter:image", content: siteUrl("/logo.png") },
      { name: "theme-color", content: BRAND.themeColor },
      { name: "google-site-verification", content: "EdCzcMeQiIyHKMd6Gv5DXbKovAgplHXEzUQ43Is_vnk" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", href: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { rel: "icon", href: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
      { rel: "icon", href: "/favicon-192x192.png", type: "image/png", sizes: "192x192" },
      { rel: "icon", href: "/favicon.png", type: "image/png", sizes: "180x180" },
      { rel: "apple-touch-icon", href: "/logo.png", sizes: "512x512" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Nunito:wght@400;600;700;800&display=swap",
      },
    ],
    scripts: [
      { async: true, src: "https://www.googletagmanager.com/gtag/js?id=G-P6K40WRVGG" },
      {
        type: "text/javascript",
        children:
          "window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', 'G-P6K40WRVGG');",
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: BRAND.name,
          alternateName: "Kelimeris",
          url: siteUrl("/"),
          inLanguage: "tr",
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang={BRAND.lang}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function isGameRoute(pathname: string) {
  return (
    pathname === "/daily" ||
    pathname === "/solo" ||
    pathname === "/maraton" ||
    pathname.startsWith("/room/")
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useUiSound();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const storyPlaying = useStoryPlaying();
  const game = isGameRoute(pathname) || (pathname === "/story" && storyPlaying);

  return (
    <QueryClientProvider client={queryClient}>
      <div
        className={
          game
            ? "relative isolate flex h-[100dvh] flex-col overflow-hidden"
            : "relative isolate flex min-h-screen flex-col"
        }
      >
        {pathname === "/daily" ? (
          <RoyalScene variant="daily" />
        ) : pathname === "/story" ? (
          <RoyalScene variant="story" />
        ) : (
          <AmbientBackground variant={game ? "game" : "default"} />
        )}
        <div className="relative z-10">
          <SiteHeader />
        </div>
        <div
          className={
            game
              ? "relative z-10 min-h-0 flex-1 overflow-hidden"
              : "relative z-10 flex-1 pb-24 md:pb-0"
          }
        >
          <Outlet />
        </div>
        {!game && (
          <div className="relative z-10">
            <SiteFooter />
          </div>
        )}
        <div className="relative z-10">
          <BottomNav />
        </div>
      </div>
    </QueryClientProvider>
  );
}
