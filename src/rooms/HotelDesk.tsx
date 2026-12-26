import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ROOMS, ZONES, roomPlace, zoneName, type StaffView, type Zone } from '../shared/building';
import { SoundHaloLogo } from '../lib/logo';
import { Button } from './ui';

const LOOK_MS = 4000;
const STATUS = { ready: 'Ready', alerted: 'Alerted, waiting', safe: 'Safe', no_answer: 'No answer. Send a person' } as const;
const ORDER = { no_answer: 0, alerted: 1, ready: 2, safe: 3 } as const;

export interface Hotel { code: string; key: string }

export function HotelDesk({ opened = null }: { opened?: Hotel | null }) {
  const [hotel, setHotel] = useState<Hotel | null>(opened);
  const [view, setView] = useState<StaffView>({ smoke: [], guests: [], log: [], report: null });
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [helper, setHelper] = useState('');
  const [card, setCard] = useState('203');
  const [qr, setQr] = useState('');
  const [zone, setZone] = useState<Zone>('A');
  const [camera, setCamera] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stopCamera = useRef<(() => void) | null>(null);

  const open = async () => {
    try {
      const r = await fetch('/api/hotel', { method: 'POST' });
      if (!r.ok) throw new Error();
      setHotel((await r.json()) as { code: string; key: string });
    } catch {
      setError('The desk could not be opened.');
    }
  };
  useEffect(() => {
    if (!hotel) return;
    const es = new EventSource(`/api/hotel/${hotel.code}/stream?key=${hotel.key}`);
    es.onmessage = (e) => { setLive(true); setView(JSON.parse(e.data) as StaffView); };
    es.onerror = () => setLive(false);
    return () => es.close();
  }, [hotel]);
  useEffect(() => () => stopCamera.current?.(), []);
  const link = hotel ? `${location.origin}/?hotel=${hotel.code}&at=${card}` : '';
  useEffect(() => { if (link) void QRCode.toDataURL(link, { margin: 1, width: 320 }).then(setQr); }, [link]);

  const post = async (path: string, body: object) => {
    const r = await fetch(`/api/hotel/${hotel?.code}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: hotel?.key, ...body }) });
    const b = (await r.json()) as { error?: string; seen?: string; danger?: boolean };
    if (!r.ok) throw new Error(b.error ?? 'That did not work.');
    return b;
  };
  const mark = (z: Zone) => {
    setError(null);
    post('smoke', { zone: z, on: !view.smoke.includes(z) }).catch((e: Error) => setError(e.message));
  };
  const watch = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: 960 } });
      const v = video.current;
      if (!v) return stream.getTracks().forEach((t) => t.stop());
      v.srcObject = stream;
      await v.play();
      let on = true;
      const at = zone;
      stopCamera.current = () => { on = false; stream.getTracks().forEach((t) => t.stop()); v.srcObject = null; stopCamera.current = null; setCamera(null); };
      setCamera('Watching');
      const c = document.createElement('canvas');
      while (on) {
        c.width = 640;
        c.height = Math.round((640 * v.videoHeight) / v.videoWidth);
        c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
        const b = await post('look', { zone: at, imageBase64: c.toDataURL('image/jpeg', 0.7).split(',')[1] });
        if (!on) break;
        setCamera(b.seen ?? 'Nothing clear');
        await new Promise((r) => setTimeout(r, LOOK_MS));
      }
    } catch (e) {
      stopCamera.current?.();
      setError(e instanceof Error ? e.message : 'The camera could not start.');
    }
  };

  if (!hotel) {
    return (
      <main className="app-ground flex min-h-screen flex-col items-start justify-center gap-6 px-8 text-slate-900 dark:text-slate-100 md:px-24">
        <h1 className="font-display text-5xl font-bold">Hotel fire desk</h1>
        <p className="max-w-xl text-lg">See smoke on the floor map, guide each guest, and find who still needs a person.</p>
        <Button className="min-h-16 text-xl" onClick={() => void open()}>Open the desk</Button>
        {error && <p role="alert">{error}</p>}
      </main>
    );
  }
  const alarm = view.smoke.length > 0;
  const guestAt = (r: string) => view.guests.filter((g) => g.room === r).sort((a, b) => ORDER[a.status] - ORDER[b.status])[0];
  const onRoute = new Set(view.guests.filter((g) => g.status !== 'safe' && g.route?.kind === 'go').flatMap((g) => (g.route?.kind === 'go' ? g.route.path : [])));
  const tone = (s?: string) => (s === 'no_answer' ? 'bg-[#8E1F19] text-white' : s === 'alerted' ? 'bg-[#F6D77A] text-[#2C2100]' : s === 'safe' ? 'bg-brand-500 text-white' : s === 'ready' ? 'bg-[#0F4887] text-white' : 'border border-line bg-card');
  const roomBox = (r: string) => {
    const g = guestAt(r);
    return <div key={r} className={`flex h-20 flex-col items-center justify-center rounded-xl font-semibold ${tone(g?.status)}`}><span>{r}</span>{g && <span className="text-xs sm:text-sm">{g.mode === 'hear' ? 'Blind' : 'Deaf'}</span>}</div>;
  };
  const zoneBox = (z: Zone, cls = '') => {
    const s = view.smoke.includes(z);
    return (
      <button key={z} type="button" aria-pressed={s} aria-label={`${zoneName(z)}, ${s ? 'smoke' : 'clear'}`} onClick={() => mark(z)}
        className={`flex cursor-pointer items-center justify-center rounded-xl font-semibold ${s ? 'bg-slate-600 text-white' : onRoute.has(z) ? 'bg-brand-300 text-slate-950' : 'border border-line bg-card'} ${cls}`}>
        {s ? 'Smoke' : z === 'A' || z === 'B' ? `Stairs ${z}` : ''}
      </button>
    );
  };
  return (
    <main className="app-ground space-y-5 p-1 sm:p-6 text-slate-900 dark:text-slate-100">
      <header className="flex flex-wrap items-center gap-3">
        <SoundHaloLogo className="h-7 w-7" />
        <h1 className="font-display text-2xl font-bold">Hotel fire desk, floor 2</h1>
        <p aria-live="assertive" className={`ml-auto rounded-full px-4 py-1.5 font-semibold ${alarm ? 'bg-[#8E1F19] text-white' : 'border border-line'}`}>{!live ? 'Not connected' : alarm ? `Smoke at ${view.smoke.map(zoneName).join(', ')}` : 'All clear'}</p>
      </header>
      <section aria-label="Floor map" className="grid grid-cols-[minmax(0,1.3fr)_repeat(6,minmax(0,1.1fr))_minmax(0,1.3fr)] gap-1 text-xs sm:gap-2 sm:text-base">
        {zoneBox('A', 'row-span-3')}
        {ROOMS.filter((r) => roomPlace(r).top).map(roomBox)}
        {zoneBox('B', 'col-start-8 row-span-3 row-start-1')}
        {ZONES.slice(1, 7).map((z) => zoneBox(z, 'h-16'))}
        {ROOMS.filter((r) => !roomPlace(r).top).map(roomBox)}
      </section>
      <div className="flex flex-wrap items-center gap-4">
        <p className="text-slate-600 dark:text-slate-300">Press the stairs or a corridor section to mark smoke, or press again to clear it.</p>
        {alarm && <Button tone="quiet" className="ml-auto" onClick={() => { post('clear', {}).catch((e: Error) => setError(e.message)); }}>All clear</Button>}
      </div>
      {error && <p role="alert" className="font-semibold text-red-700 dark:text-red-300">{error}</p>}
      {view.report && !alarm && (
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="font-display text-xl font-semibold">Drill report</h2>
          <p className="mt-1">Lasted {Math.round((view.report.endedAt - view.report.startedAt) / 1000)} seconds. {view.report.rows.filter((r) => r.seconds !== null).length} of {view.report.rows.length} guests said they were safe.</p>
          <table className="mt-3 w-full text-left">
            <thead><tr><th className="py-1">Room</th><th>Guest</th><th>Said safe after</th><th>Person sent</th></tr></thead>
            <tbody>{view.report.rows.map((r, i) => <tr key={i} className="border-t border-line"><td className="py-1.5">{r.room}</td><td>{r.mode === 'hear' ? 'Blind' : 'Deaf'}</td><td>{r.seconds === null ? 'Did not say' : `${r.seconds} s`}</td><td>{r.helper ?? 'None'}</td></tr>)}</tbody>
          </table>
        </section>
      )}
      <div className="grid gap-5 md:grid-cols-3">
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="font-display text-xl font-semibold">Rescue list</h2>
          <label className="mt-2 block text-sm font-semibold">Staff member going
            <input value={helper} maxLength={24} onChange={(e) => setHelper(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-400 bg-transparent px-3 py-2 text-base" />
          </label>
          {view.guests.length === 0 && <p className="mt-2">No guest phones yet.</p>}
          <ul className="divide-y divide-line">
            {[...view.guests].sort((a, b) => ORDER[a.status] - ORDER[b.status]).map((g) => (
              <li key={g.id} className="py-2.5"><b>Room {g.room}</b>, {g.mode === 'hear' ? 'blind' : 'deaf'} guest<br /><span className={g.status === 'no_answer' ? 'font-bold text-red-700 dark:text-red-300' : ''}>{STATUS[g.status]}</span>{!g.online && ', phone offline'}{g.reported && <><br />Says the way is blocked</>}{g.helper ? <><br /><b>{g.helper} is going</b></> : (g.status === 'no_answer' || g.reported || g.route?.kind === 'stay') && g.status !== 'safe' && (
                <button type="button" className="mt-2 block min-h-11 cursor-pointer rounded-full bg-brand-500 px-5 font-semibold text-white" onClick={() => { setError(null); post('going', { id: g.id, name: helper }).catch((e: Error) => setError(e.message)); }}>{helper.trim() ? `Send ${helper.trim()}` : 'Send a person'}</button>
              )}</li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border border-line bg-card p-5">
          <h2 className="font-display text-xl font-semibold">Live log</h2>
          <ol className="mt-2 max-h-56 space-y-1.5 overflow-auto">
            {view.log.map((l, i) => <li key={i} className="text-sm"><span className="tabular-nums text-slate-600 dark:text-slate-300">{new Date(l.at).toLocaleTimeString([], { hour12: false })}</span> {l.text}</li>)}
          </ol>
        </section>
        <section className="space-y-3 rounded-xl border border-line bg-card p-5">
          <h2 className="font-display text-xl font-semibold">Room card and camera</h2>
          <div className="flex gap-4">
            {qr && <img src={qr} alt={`QR code for room ${card}`} className="h-24 w-24 rounded-lg" />}
            <label className="font-semibold">Room card
              <select value={card} onChange={(e) => setCard(e.target.value)} className="mt-1 block rounded-lg border border-slate-400 bg-card px-3 py-2">{ROOMS.map((r) => <option key={r}>{r}</option>)}</select>
              <a className="mt-1 block font-normal underline" href={link} target="_blank" rel="noreferrer">Open as guest</a>
            </label>
          </div>
          <label className="block font-semibold">Camera looks at
            <select value={zone} disabled={camera !== null} onChange={(e) => setZone(e.target.value as Zone)} className="ml-2 rounded-lg border border-slate-400 bg-card px-3 py-2">{ZONES.map((z) => <option key={z} value={z}>{zoneName(z)}</option>)}</select>
          </label>
          <video ref={video} muted playsInline className={camera ? 'w-full rounded-lg' : 'hidden'} />
          {camera && <p role="status">{camera}</p>}
          <Button tone="quiet" onClick={() => (camera ? stopCamera.current?.() : void watch())}>{camera ? 'Stop camera' : 'Start camera'}</Button>
          <p className="text-sm text-slate-600 dark:text-slate-300">While the camera is on, one picture every few seconds goes to Google Gemini. Pictures are not stored here.</p>
        </section>
      </div>
    </main>
  );
}
