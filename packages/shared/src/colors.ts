export const PALETTE = {
  spaceBg: "#10142D",
  mysticSky: "#312E81",
  magicPurple: "#A855F7",
  energyCyan: "#22D3EE",
  legendGold: "#FFD166",
  dragonFire: "#FF5A36",
  dangerRed: "#EF4444",
  healGreen: "#34D399",
  textMain: "#FFFFFF",
} as const;

export const SPECIES_CONFIG = {
  fire: {
    id: "fire" as const,
    name: "Rồng Lửa",
    primaryColor: 0xff5a36,
    secondaryColor: 0xffd166,
    accentColor: 0xef4444,
    bellyColor: 0xffedd5,
  },
  ice: {
    id: "ice" as const,
    name: "Rồng Băng",
    primaryColor: 0x22d3ee,
    secondaryColor: 0xe0f2fe,
    accentColor: 0x38bdf8,
    bellyColor: 0xf0f9ff,
  },
  forest: {
    id: "forest" as const,
    name: "Rồng Rừng",
    primaryColor: 0x34d399,
    secondaryColor: 0xa7f3d0,
    accentColor: 0x10b981,
    bellyColor: 0xecfdf5,
  },
} as const;
