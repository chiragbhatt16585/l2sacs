export const colors = {
  primary: '#426dc9',
  primaryDark: '#2f549e',
  primarySoft: '#e7eefb',
  bg: '#eef1f0',
  card: '#ffffff',
  text: '#1b1f1e',
  muted: '#5c6762',
  line: '#d7dfdb',
  good: '#1e8e3e',
  goodSoft: '#e5f6ea',
  warn: '#b26a00',
  warnSoft: '#fff4e5',
  bad: '#c5221f',
  badSoft: '#fdecea',
  info: '#426dc9',
  infoSoft: '#e7eefb',
  white: '#ffffff',
  input: '#8aa0c8',
};

export const toneColor = {
  good: colors.good,
  warn: colors.warn,
  bad: colors.bad,
  muted: colors.muted,
  info: colors.info,
} as const;

export const toneSoft = {
  good: colors.goodSoft,
  warn: colors.warnSoft,
  bad: colors.badSoft,
  muted: '#eef1f0',
  info: colors.infoSoft,
} as const;

export type Tone = keyof typeof toneColor;
