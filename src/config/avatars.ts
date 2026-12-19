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
    src: "/avatars/siyah-kedi.png",
    price: 0,
  },
  {
    id: "kiz-kedi",
    name: "Kız Kedi",
    src: "/avatars/kiz-kedi.png",
    price: 50,
  },
  {
    id: "robot",
    name: "Robot",
    src: "/avatars/robot.png",
    price: 200,
  },
  {
    id: "ejderha",
    name: "Ejderha",
    src: "/avatars/ejderha.png",
    price: 200,
  },
];

export const FREE_AVATARS = AVATARS.filter((a) => a.price === 0);

export function getAvatarById(id: string): AvatarDef | undefined {
  return AVATARS.find((a) => a.id === id);
}

export function getAvatarBySrc(src: string | null | undefined): AvatarDef | undefined {
  if (!src) return undefined;
  return AVATARS.find((a) => a.src === src);
}
