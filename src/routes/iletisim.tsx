import { createFileRoute } from "@tanstack/react-router";
import { BRAND, canonicalLink, pageTitle } from "@/config/brand";

export const Route = createFileRoute("/iletisim")({
  head: () => ({
    meta: [
      { title: pageTitle("İletişim") },
      {
        name: "description",
        content: `${BRAND.name} ekibine ulaş: öneri, geri bildirim ve iş birliği talepleri için.`,
      },
      { property: "og:title", content: pageTitle("İletişim") },
      { property: "og:description", content: `${BRAND.name} ekibine ulaşın.` },
    ],
    links: [canonicalLink("/iletisim")],
  }),
  component: IletisimPage,
});

function IletisimPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl sm:text-4xl font-bold">İletişim</h1>
      <p className="mt-4 text-muted-foreground leading-relaxed">
        Öneri, geri bildirim veya iş birliği için bize e-posta gönderebilirsin.
      </p>
      <div className="mt-6 card-soft p-6">
        <p className="text-sm text-muted-foreground">E-posta</p>
        <a
          href={`mailto:${BRAND.email}`}
          className="mt-1 inline-block text-lg font-semibold hover:text-primary transition"
        >
          {BRAND.email}
        </a>
      </div>
    </main>
  );
}
