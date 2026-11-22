import type { WatchFinish } from '../three/watchScene';

type Pose = {
  distance: number;
  focus: number;
  pitch: number;
  turn: number;
  roll: number;
};

type Shot = {
  endsAt: number;
  finish: WatchFinish;
  caption: string;
  title: string;
  italic?: string;
  from: Pose;
  to: Pose;
};

export const filmShots: readonly Shot[] = [
  {
    endsAt: 5.5,
    finish: 'solstice',
    caption: 'THE AURA FILM',
    title: 'A Study',
    italic: 'in Time.',
    from: { distance: 15.1, focus: 0, pitch: 0.14, turn: -0.48, roll: -0.12 },
    to: { distance: 13.4, focus: 0.08, pitch: 0.06, turn: -0.08, roll: -0.27 },
  },
  {
    endsAt: 10.7,
    finish: 'solstice',
    caption: 'SOLSTICE · CHAMPAGNE',
    title: 'Light on',
    italic: 'metal.',
    from: { distance: 8.8, focus: 0.18, pitch: 0.30, turn: -0.50, roll: -0.42 },
    to: { distance: 7.3, focus: 0.36, pitch: 0.14, turn: -0.23, roll: -0.31 },
  },
  {
    endsAt: 15.9,
    finish: 'nocturne',
    caption: 'NOCTURNE · ONYX',
    title: 'Into the',
    italic: 'dark.',
    from: { distance: 14.5, focus: 0, pitch: -0.04, turn: 0.43, roll: 0.33 },
    to: { distance: 12.2, focus: 0.08, pitch: 0.14, turn: -0.19, roll: 0.09 },
  },
  {
    endsAt: 21.1,
    finish: 'meridian',
    caption: 'MERIDIAN · OXBLOOD',
    title: 'Warmth',
    italic: 'in motion.',
    from: { distance: 9.3, focus: -0.14, pitch: 0.37, turn: -0.39, roll: -0.35 },
    to: { distance: 12.5, focus: 0, pitch: 0.09, turn: 0.35, roll: 0.22 },
  },
  {
    endsAt: 26,
    finish: 'solstice',
    caption: 'THE COLLECTION',
    title: 'AURA',
    from: { distance: 14.5, focus: 0.02, pitch: 0.10, turn: -0.34, roll: -0.16 },
    to: { distance: 15.1, focus: 0, pitch: 0.03, turn: -0.10, roll: -0.09 },
  },
];

export const filmDuration = 26;

function ease(progress: number) {
  const clamped = Math.max(0, Math.min(1, progress));
  return clamped * clamped * (3 - 2 * clamped);
}

function mix(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

export function getFilmFrame(time: number) {
  const lastIndex = filmShots.length - 1;
  const nextIndex = filmShots.findIndex((shot) => time < shot.endsAt);
  const index = nextIndex < 0 ? lastIndex : nextIndex;
  const shot = filmShots[index];
  const startsAt = filmShots[index - 1]?.endsAt ?? 0;
  const sinceCut = time - startsAt;
  const untilCut = shot.endsAt - time;
  const fadeIn = index === 0 ? 1 : ease(sinceCut / 0.52);
  const fadeOut = index === lastIndex ? 1 : ease(untilCut / 0.48);
  const pace = ease(sinceCut / (shot.endsAt - startsAt));
  const { from, to } = shot;
  return {
    shot,
    index,
    watchOpacity: Math.min(fadeIn, fadeOut),
    titlesOpacity: Math.min(index === 0 ? 1 : ease((sinceCut - 0.3) / 0.48), index === lastIndex ? 1 : ease(untilCut / 0.64)),
    distance: mix(from.distance, to.distance, pace),
    focus: mix(from.focus, to.focus, pace),
    pitch: mix(from.pitch, to.pitch, pace),
    turn: mix(from.turn, to.turn, pace),
    roll: mix(from.roll, to.roll, pace),
    keyPosition: -3.4 + 1.7 * Math.sin(time * 0.59),
  };
}

export type FilmFrame = ReturnType<typeof getFilmFrame>;

export function filmTimeLabel(seconds: number) {
  return `0:${Math.floor(seconds).toString().padStart(2, '0')}`;
}
