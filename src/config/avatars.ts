export type AvatarDef = {
  id: string;
  name: string;
  src: string;
  price: number; // 0 = ücretsiz
};

export const AVATARS: AvatarDef[] = [
  {
    id: "siyah-kedi",
    name: "Siyah Kedi",
    src: "/avatars/siyah-kedi.png?v=2",
    price: 0,
  },
  {
    id: "kiz-kedi",
    name: "Sarı Kedi",
    src: "/avatars/kiz-kedi.png?v=2",
    price: 50,
  },
  {
    id: "robot",
    name: "Robot",
    src: "/avatars/robot.png?v=2",
    price: 200,
  },
  {
    id: "ejderha",
    name: "Ejderha",
    src: "/avatars/ejderha.png?v=2",
    price: 200,
  },
  {
    id: "kurt",
    name: "Kurt",
    src: "/avatars/kurt.png?v=2",
    price: 400,
  },
  {
    id: "beyaz-sovalye",
    name: "Beyaz Şövalye",
    src: "/avatars/beyaz-sovalye.png?v=2",
    price: 375,
  },
  {
    id: "samuray",
    name: "Samuray",
    src: "/avatars/samuray.png?v=2",
    price: 350,
  },
  {
    id: "ninja",
    name: "Ninja",
    src: "/avatars/ninja.png?v=2",
    price: 325,
  },
  {
    id: "buyucu",
    name: "Büyücü",
    src: "/avatars/buyucu.png?v=2",
    price: 300,
  },
  {
    id: "viking",
    name: "Viking",
    src: "/avatars/viking.png?v=2",
    price: 275,
  },
  {
    id: "hayalet",
    name: "Hayalet",
    src: "/avatars/hayalet.png?v=2",
    price: 150,
  },
];

export const FREE_AVATARS = AVATARS.filter((a) => a.price === 0);

export function normalizeAvatarSrc(src: string | null | undefined): string | null {
  if (!src) return null;
  const clean = src.trim();
  if (!clean) return null;
  const [path] = clean.split("?");
  return path || clean;
}

export function getAvatarById(id: string): AvatarDef | undefined {
  return AVATARS.find((a) => a.id === id);
}

export function getAvatarBySrc(src: string | null | undefined): AvatarDef | undefined {
  const normalized = normalizeAvatarSrc(src);
  if (!normalized) return undefined;
  return AVATARS.find((a) => normalizeAvatarSrc(a.src) === normalized);
}
