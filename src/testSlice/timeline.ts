// Exact Section 1 opening hook timeline measured directly from Ms_Cole_audio_1_1caf8d88.wav
// (24kHz mono 16-bit PCM, real total clip duration 42.25s; opening hook ends at 20.68s before "Three weeks ago..." at 22.07s)
// Updated post-audit: 10 shots (avg 2.13s) with Shot 8 split into 8a walk-up (1.82s) + 8b car-door handle insert (1.66s)

export const SLICE_W = 1280;
export const SLICE_H = 720;
export const SLICE_DURATION = 21.3;
export const DEFAULT_VO_URL = '/assets/aistudio/Ms_Cole_audio_1_1caf8d88.wav';
export const DEFAULT_VO_LABEL = 'Ms Cole audio 1.wav';

// Rulebook Section 11 pure silence drop window (1.76s, within 0.8-1.8s rule)
export const SILENCE_DROP_START = 6.14;
export const SILENCE_DROP_END = 7.9;

export type ShotId =
  | 's1-lot-spotlight'
  | 's2-cole-nameplate'
  | 's3-classroom-loved'
  | 's4-cole-desat-x'
  | 's5-fake-id-stamp'
  | 's6-birdie-chat'
  | 's7-nz-profile-map'
  | 's8a-tori-walk'
  | 's8b-door-handle'
  | 's9-momo-10sec';

export interface ShotDef {
  id: ShotId;
  index: number;
  label: string;
  start: number;
  end: number;
  transition: 'hard' | 'flash';
  musicMood: 'setup' | 'silence' | 'suspense';
}

export const SHOTS: ShotDef[] = [
  { id: 's1-lot-spotlight', index: 1, label: 'Lot Spotlight', start: 0.0, end: 2.9, transition: 'hard', musicMood: 'setup' },
  { id: 's2-cole-nameplate', index: 2, label: 'Ms. Cole OTS', start: 2.9, end: 4.82, transition: 'hard', musicMood: 'setup' },
  { id: 's3-classroom-loved', index: 3, label: 'Art Class', start: 4.82, end: 6.14, transition: 'hard', musicMood: 'setup' },
  { id: 's4-cole-desat-x', index: 4, label: 'Not Ms. Cole', start: 6.14, end: 8.44, transition: 'hard', musicMood: 'silence' },
  { id: 's5-fake-id-stamp', index: 5, label: 'FAKE ID Stamp', start: 8.44, end: 10.56, transition: 'hard', musicMood: 'suspense' },
  { id: 's6-birdie-chat', index: 6, label: 'Birdie Chat', start: 10.56, end: 12.6, transition: 'flash', musicMood: 'suspense' },
  { id: 's7-nz-profile-map', index: 7, label: 'New Zealand', start: 12.6, end: 15.48, transition: 'hard', musicMood: 'suspense' },
  { id: 's8a-tori-walk', index: 8, label: 'Tori Walk-Up', start: 15.48, end: 17.3, transition: 'hard', musicMood: 'suspense' },
  { id: 's8b-door-handle', index: 9, label: 'Door Handle', start: 17.3, end: 18.96, transition: 'hard', musicMood: 'suspense' },
  { id: 's9-momo-10sec', index: 10, label: '10 Seconds', start: 18.96, end: SLICE_DURATION, transition: 'hard', musicMood: 'suspense' },
];

export interface CaptionWord {
  text: string;
  start: number;
  end: number;
  accent?: 'gold' | 'pink' | 'cyan';
}

export interface CaptionChunk {
  start: number;
  end: number;
  words: CaptionWord[];
}

function buildWords(
  start: number,
  end: number,
  tokens: string[],
  accents: Record<string, 'pink' | 'cyan'> = {}
): CaptionChunk {
  const weights = tokens.map((t) =>
    Math.max(1.8, t.replace(/[^a-zA-Z0-9]/g, '').length * 0.72 + (/[.,!?—]/.test(t) ? 1.1 : 0))
  );
  const totalW = weights.reduce((a, b) => a + b, 0);
  let cur = start;
  const words: CaptionWord[] = tokens.map((text, i) => {
    const dur = ((end - start) * weights[i]) / totalW;
    const wStart = cur;
    cur += dur;
    const clean = text.toLowerCase().replace(/[^a-z0-9]/g, '');
    return {
      text,
      start: wStart,
      end: cur,
      accent: accents[clean] ?? 'gold',
    };
  });
  return { start, end, words };
}

// Box-free karaoke caption chunks aligned verbatim to real measured WAV speech bursts
// Apply -40ms perceptual lead compensation so yellow highlight lands dead-on each syllable
function buildWordsLead(
  start: number,
  end: number,
  tokens: string[],
  accents: Record<string, 'pink' | 'cyan'> = {}
): CaptionChunk {
  const lead = -0.04;
  return buildWords(Math.max(0, start + lead), Math.max(0.05, end + lead), tokens, accents);
}

export const CAPTION_CHUNKS: CaptionChunk[] = [
  // #1: 0.02 - 2.49s (exact measured WAV!)
  buildWordsLead(0.02, 1.18, ['See', 'the', 'woman', 'standing', 'by']),
  buildWordsLead(1.18, 2.49, ['that', 'car', 'with', 'my', 'best', 'friend?']),

  // #2: 2.95 - 3.62s, #3: 3.92 - 4.69s
  buildWordsLead(2.95, 3.62, ['That’s', 'Ms.', 'Cole—']),
  buildWordsLead(3.92, 4.69, ['our', 'new', 'art', 'teacher.']),

  // #4: 4.89 - 5.59s
  buildWordsLead(4.89, 5.59, ['Everybody', 'loves', 'her.']),

  // #5: 6.21 - 6.65s, #6: 7.12 - 8.21s
  buildWordsLead(6.21, 6.65, ['Except,']),
  buildWordsLead(7.12, 8.21, ['she’s', 'not', 'Ms.', 'Cole.'], { not: 'pink' }),

  // #7: 8.51 - 9.84s
  buildWordsLead(8.51, 9.84, ['And', 'she’s', 'not', 'even', 'a', 'real', 'teacher.'], {
    not: 'pink',
    real: 'cyan',
  }),

  // #8: 10.63 - 11.27s, #9: 11.70 - 14.84s (exact measured WAV!)
  buildWordsLead(10.63, 11.27, ['She’s', 'Birdie,'], { birdie: 'cyan' }),
  buildWordsLead(11.7, 12.66, ['a', 'stranger', 'who', 'told', 'me']),
  buildWordsLead(12.66, 13.84, ['she', 'was', 'a', '20-year-old', 'girl'], { '20yearold': 'cyan' }),
  buildWordsLead(13.84, 14.84, ['living', 'in', 'New', 'Zealand.'], { zealand: 'cyan' }),

  // #10-#11: 15.55 - 16.33s, #12: 16.73 - 20.68s
  buildWordsLead(15.55, 16.33, ['And', 'right', 'now,']),
  buildWordsLead(16.73, 17.75, ['my', 'best', 'friend', 'Tori', 'is']),
  buildWordsLead(17.75, 18.95, ['reaching', 'for', 'her', 'car', 'door']),
  buildWordsLead(18.98, 19.52, ['and', 'I', 'have', 'about']),
  buildWordsLead(19.52, 20.68, ['ten', 'seconds', 'to', 'stop', 'her.'], {
    ten: 'pink',
    stop: 'pink',
  }),
];

export type SfxKind =
  | 'whoosh'
  | 'pop'
  | 'click'
  | 'stamp'
  | 'ping'
  | 'tick'
  | 'latch'
  | 'thump'
  | 'shutter'
  | 'heartbeat'
  | 'slash';

export interface SfxCue {
  id: string;
  time: number;
  kind: SfxKind;
  vol: number; // % of voice (0..1)
}

// SFX offsets & boosted punchy volumes per Playground audit Section 7
export const SFX_CUES: SfxCue[] = [
  { id: 's1-open', time: 0.0, kind: 'whoosh', vol: 0.42 },
  { id: 's1-spot', time: 0.42, kind: 'thump', vol: 0.72 },
  { id: 's1-pop2', time: 1.7, kind: 'pop', vol: 0.36 },
  { id: 's2-cut', time: 2.86, kind: 'whoosh', vol: 0.42 },
  { id: 's2-badge', time: 3.0, kind: 'pop', vol: 0.56 },
  { id: 's3-cut', time: 4.78, kind: 'whoosh', vol: 0.4 },
  { id: 's3-pop', time: 4.98, kind: 'pop', vol: 0.46 },
  { id: 's4-thump', time: 6.14, kind: 'thump', vol: 0.76 },
  { id: 's4-slash', time: 7.4, kind: 'slash', vol: 0.66 },
  { id: 's4-badge', time: 7.52, kind: 'pop', vol: 0.56 },
  { id: 's5-cut', time: 8.4, kind: 'whoosh', vol: 0.44 },
  { id: 's5-stamp', time: 9.52, kind: 'stamp', vol: 0.94 },
  { id: 's6-whoosh', time: 10.52, kind: 'whoosh', vol: 0.46 },
  { id: 's6-flash', time: 10.56, kind: 'shutter', vol: 0.6 },
  { id: 's6-bub1', time: 10.62, kind: 'ping', vol: 0.46 },
  { id: 's6-bub2', time: 11.01, kind: 'pop', vol: 0.4 },
  { id: 's6-bub3', time: 11.51, kind: 'ping', vol: 0.52 },
  { id: 's7-pop', time: 12.6, kind: 'ping', vol: 0.44 },
  { id: 's7-pin', time: 13.8, kind: 'click', vol: 0.52 },
  { id: 's7-warn', time: 14.5, kind: 'thump', vol: 0.58 },
  { id: 's8a-cut', time: 15.44, kind: 'whoosh', vol: 0.42 },
  { id: 's8b-cut', time: 17.26, kind: 'whoosh', vol: 0.44 },
  { id: 's8b-hb0', time: 17.5, kind: 'heartbeat', vol: 0.48 },
  { id: 's8b-latch', time: 18.65, kind: 'latch', vol: 0.68 },
  { id: 's9-hb1', time: 19.0, kind: 'heartbeat', vol: 0.66 },
  { id: 's9-ck1', time: 19.04, kind: 'tick', vol: 0.5 },
  { id: 's9-hb2', time: 19.95, kind: 'heartbeat', vol: 0.72 },
  { id: 's9-ck2', time: 20.0, kind: 'tick', vol: 0.52 },
  { id: 's9-hb3', time: 20.85, kind: 'heartbeat', vol: 0.78 },
  { id: 's9-ck3', time: 20.92, kind: 'tick', vol: 0.54 },
];

const SFX_TIME_MAP = new Map<string, number>(SFX_CUES.map((c) => [c.id, c.time]));

export function getSfxTime(id: string, fallback: number): number {
  return SFX_TIME_MAP.get(id) ?? fallback;
}

export function getShotAt(t: number): ShotDef {
  for (const s of SHOTS) {
    if (t >= s.start && t < s.end) return s;
  }
  return SHOTS[SHOTS.length - 1];
}

export function getCaptionAt(t: number): CaptionChunk | null {
  for (const c of CAPTION_CHUNKS) {
    if (t >= c.start && t <= c.end) return c;
  }
  return null;
}
