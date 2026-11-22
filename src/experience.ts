export const FILM_LENGTH = 30

export const finishes = [
  { name: 'Obsidian', color: '#302735', metal: '#5e506b', accent: '#c096ff', roughness: 0.34 },
  { name: 'Moonstone', color: '#aba2b9', metal: '#ae9fc2', accent: '#eee2ff', roughness: 0.27 },
  { name: 'Amethyst', color: '#644885', metal: '#786096', accent: '#d3a2ff', roughness: 0.31 },
] as const

export const chapters = [
  { start: 0, title: 'First light' },
  { start: 7, title: 'Form in motion' },
  { start: 14, title: 'A study in finishes' },
  { start: 24, title: 'The reveal' },
] as const

export type FinishIndex = 0 | 1 | 2
export type Playback = 'explore' | 'playing' | 'paused' | 'complete'
export type ViewCommand = { kind: 'in' | 'out' | 'left' | 'right' | 'reset'; count: number }
