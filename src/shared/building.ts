/** One hotel floor as a small graph. Column 0 is stairs A, 1 to 6 are corridor sections, 7 is stairs B. */
export const COLUMNS = 6;
export const ZONES = ['A', 'C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'B'] as const;
export type Zone = (typeof ZONES)[number];
export const ROOMS = Array.from({ length: COLUMNS * 2 }, (_, i) => String(201 + i));
export const ANSWER_MS = 60_000;

export const isZone = (z: unknown): z is Zone => ZONES.includes(z as Zone);
export const isRoom = (r: unknown): r is string => ROOMS.includes(r as string);
export const zoneName = (z: Zone) => (z === 'A' || z === 'B' ? `stairs ${z}` : `corridor ${z[1]}`);
/** Rooms 201 to 206 are above the corridor, 207 to 212 below it. */
export const roomPlace = (room: string) => {
  const i = ROOMS.indexOf(room);
  return { column: (i % COLUMNS) + 1, top: i < COLUMNS };
};

export type Route =
  | { kind: 'go'; exit: 'A' | 'B'; path: Zone[]; side: 'left' | 'right'; doors: number; steps: string[] }
  | { kind: 'stay'; steps: string[] };

const STAY: Route = { kind: 'stay', steps: ['Stay in your room', 'Close the door', 'Put wet cloth along the gap', 'Go to the window and wait'] };

/** Breadth-first search over sections with no smoke. No way through means stay, never a guess. */
export function findRoute(room: string, smoke: Iterable<Zone>): Route {
  if (!isRoom(room)) throw new Error('Unknown room');
  const blocked = new Set(smoke);
  const { column, top } = roomPlace(room);
  if (blocked.has(ZONES[column])) return STAY;
  const from = new Map<number, number | null>([[column, null]]);
  const queue = [column];
  while (queue.length) {
    const at = queue.shift() as number;
    if (at === 0 || at === ZONES.length - 1) {
      const path: Zone[] = [];
      for (let n: number | null = at; n !== null; n = from.get(n) ?? null) path.unshift(ZONES[n]);
      const right = at > column;
      const doors = path.length - 2;
      const exit = right ? 'B' : 'A';
      return {
        kind: 'go', exit, path, side: right === top ? 'left' : 'right', doors,
        steps: [
          // Facing the corridor from the top row, the map's right is the guest's left hand.
          `Turn ${right === top ? 'left' : 'right'} from your door`,
          ...(doors > 0 ? [`Pass ${doors} ${doors === 1 ? 'door' : 'doors'}`] : []),
          `Stairs ${exit} straight ahead`,
        ],
      };
    }
    for (const next of [at - 1, at + 1]) {
      if (next < 0 || next >= ZONES.length || from.has(next) || blocked.has(ZONES[next])) continue;
      from.set(next, at);
      queue.push(next);
    }
  }
  return STAY;
}

export type Lang = 'en' | 'hi';
/** Fixed sentences, so no translation service is needed during a fire. */
export function routeSteps(r: Route, lang: Lang): string[] {
  if (lang === 'en') return r.steps;
  if (r.kind === 'stay') return ['कमरे में ही रहें', 'दरवाज़ा बंद रखें', 'दरवाज़े के नीचे गीला कपड़ा रखें', 'खिड़की के पास जाकर इंतज़ार करें'];
  return [
    `दरवाज़े से निकलकर ${r.side === 'left' ? 'बाएँ' : 'दाएँ'} मुड़ें`,
    ...(r.doors > 0 ? [`${r.doors} ${r.doors === 1 ? 'दरवाज़ा' : 'दरवाज़े'} पार करें`] : []),
    `सामने सीढ़ी ${r.exit} है`,
  ];
}

export const spokenRoute = (r: Route, changed: boolean, lang: Lang = 'en'): string =>
  lang === 'hi' ? spokenHindi(r, changed) : `${changed ? 'Stop. The way has changed.' : r.kind === 'go' ? 'Fire. Leave now. Do not use the lift.' : 'Fire.'} ${
    r.kind === 'stay' ? 'There is no clear way out.' : ''
  } ${r.steps.map((s) => `${s}.`).join(' ')}`.replace(/\s+/g, ' ');

const spokenHindi = (r: Route, changed: boolean): string =>
  [
    changed ? 'रुकिए। रास्ता बदल गया है।' : r.kind === 'go' ? 'आग लगी है। अभी बाहर निकलें। लिफ़्ट का इस्तेमाल न करें।' : 'आग लगी है।',
    r.kind === 'stay' ? 'बाहर जाने का कोई सुरक्षित रास्ता नहीं है।' : '',
    ...routeSteps(r, 'hi').map((s) => `${s}।`),
  ].filter(Boolean).join(' ');

export type GuestStatus = 'ready' | 'alerted' | 'safe' | 'no_answer';
export interface DrillReport {
  startedAt: number;
  endedAt: number;
  rows: { room: string; mode: 'see' | 'hear'; seconds: number | null; helper: string | null }[];
}
export interface StaffView {
  smoke: Zone[];
  guests: { room: string; mode: 'see' | 'hear'; status: GuestStatus; online: boolean; route: Route | null; reported: boolean; helper: string | null; id: string }[];
  log: { at: number; text: string }[];
  report: DrillReport | null;
}
export interface GuestView { room: string; alarm: boolean; safe: boolean; route: Route | null; deadline: number | null; helper: string | null; clearedAt: number | null }
