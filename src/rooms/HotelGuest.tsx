import { useEffect, useRef, useState } from 'react';
import { ROOMS, routeSteps, spokenRoute, type GuestView, type Lang } from '../shared/building';
import { unlockSound, wakeTone } from '../lib/wake';
import { holdScreenAwake } from '../lib/listener-screen';
import { Button, Shell } from './ui';

export function HotelGuest({ code, room: preset, auto }: { code: string; room: string | null; auto: 'see' | 'hear' | null }) {
  const [room, setRoom] = useState(preset && ROOMS.includes(preset) ? preset : '');
  const [token, setToken] = useState<string | null>(null);
  const [mode, setMode] = useState<'see' | 'hear'>('see');
  const [lang, setLang] = useState<Lang>('en');
  const [view, setView] = useState<GuestView | null>(null);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const spoken = useRef<string | null>(null);

  const say = (words: string) => {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(words);
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  };

  const join = async (m: 'see' | 'hear') => {
    setError(null);
    // Sound and speech are allowed only after a tap, so this also unlocks them for the alert.
    unlockSound();
    if (m === 'hear') say(lang === 'hi' ? 'आप सुरक्षा सूची में हैं।' : 'You are covered.');
    try {
      const r = await fetch(`/api/hotel/${code}/join`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room, mode: m }) });
      const b = (await r.json()) as { token?: string; error?: string };
      if (!r.ok || !b.token) throw new Error(b.error ?? 'Could not join.');
      setMode(m);
      setToken(b.token);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join.');
    }
  };

  const joined = useRef(false);
  useEffect(() => {
    if (!auto || !room || joined.current) return;
    joined.current = true;
    void join(auto);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!token) return;
    const release = holdScreenAwake();
    const es = new EventSource(`/api/hotel/${code}/stream?token=${token}`);
    let last = Date.now();
    const alive = () => { last = Date.now(); setLive(true); };
    es.onmessage = (e) => { alive(); setView(JSON.parse(e.data) as GuestView); };
    es.addEventListener('beat', alive);
    const t = window.setInterval(() => { if (Date.now() - last > 12_000) setLive(false); }, 1000);
    return () => { es.close(); release(); window.clearInterval(t); };
  }, [token, code]);

  const route = view?.route ?? null;
  const danger = !!view?.alarm && !view.safe && !!route;
  const words = danger && route ? route.steps.join('|') : null;
  useEffect(() => {
    if (!words || !route) {
      spoken.current = null;
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      navigator.vibrate?.(0);
      return;
    }
    const changed = spoken.current !== null && spoken.current !== words;
    spoken.current = words;
    const alert = (first: boolean) => {
      navigator.vibrate?.(changed && first ? [900, 200, 900] : [400, 150, 400, 150, 400]);
      if (!changed || !first) wakeTone();
      // The first alert wakes the guest, then speaks. A changed way is spoken at once.
      if (mode === 'hear') window.setTimeout(() => { if (spoken.current === words) say(spokenRoute(route, changed && first, lang)); }, changed && first ? 0 : 3200);
    };
    alert(true);
    const t = window.setInterval(() => alert(false), mode === 'hear' ? 18_000 : 10_000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [words, mode]);

  const helper = view?.helper ?? null;
  useEffect(() => {
    if (!helper || !danger) return;
    navigator.vibrate?.([120, 100, 120]);
    if (mode === 'hear') say(lang === 'hi' ? `${helper} आपकी मदद के लिए आ रहे हैं।` : `${helper} is coming to help you.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [helper]);
  const clearedAt = view?.clearedAt ?? null;
  useEffect(() => {
    if (clearedAt && Date.now() - clearedAt < 10_000 && mode === 'hear') say(lang === 'hi' ? 'अब सब ठीक है।' : 'All clear. The hotel says the danger is over.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearedAt]);

  const blocked = async () => {
    try {
      const r = await fetch(`/api/hotel/${code}/blocked`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
      if (!r.ok) throw new Error();
    } catch {
      setError(hi ? 'होटल तक सूचना नहीं पहुँची। वापस मुड़ें।' : 'The hotel was not told. Turn back.');
    }
  };
  const hi = lang === 'hi';

  const safe = async () => {
    try {
      const r = await fetch(`/api/hotel/${code}/safe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
      if (!r.ok) throw new Error();
    } catch {
      setError('The hotel was not told. Try again, or tell staff.');
    }
  };

  if (danger && route) {
    const stay = route.kind === 'stay';
    return (
      <div className="on-signal flex min-h-screen flex-col justify-between gap-6 p-7 text-white" style={{ background: '#8E1F19' }}>
        {mode === 'see' && <div aria-hidden="true" className="wake-frame pointer-events-none fixed inset-0" />}
        <p className="text-lg font-semibold">{hi ? 'कमरा' : 'Room'} {view?.room}</p>
        <div className="space-y-6" aria-live={mode === 'hear' ? 'off' : 'assertive'}>
          <h1 className="font-display text-6xl font-extrabold leading-none">{hi ? (stay ? 'अंदर रहें' : 'अभी निकलें') : stay ? 'Stay inside' : 'Leave now'}</h1>
          <ol className="space-y-3">
            {routeSteps(route, lang).map((s, i) => (
              <li key={s} className="flex gap-3 text-3xl font-bold leading-tight"><span aria-hidden="true">{i + 1}</span><span>{s}</span></li>
            ))}
          </ol>
          <p className="text-lg">{hi ? (stay ? 'होटल को पता है कि आप यहाँ हैं।' : 'लिफ़्ट का इस्तेमाल न करें।') : stay ? 'The hotel knows you are here.' : 'Do not use the lift.'}</p>
          {helper && <p className="rounded-2xl bg-white/15 px-5 py-4 text-2xl font-bold">{hi ? `${helper} मदद के लिए आ रहे हैं` : `${helper} is coming to help you`}</p>}
        </div>
        <div className="space-y-3">
          {!live && <p role="alert" className="text-lg font-bold">Connection lost. This may be out of date.</p>}
          {error && <p role="alert" className="text-lg font-bold">{error}</p>}
          <button type="button" autoFocus onClick={() => void safe()} className="min-h-24 w-full cursor-pointer rounded-3xl bg-white text-3xl font-bold text-slate-950">{hi ? 'मैं सुरक्षित हूँ' : 'I am safe'}</button>
          {!stay && <button type="button" onClick={() => void blocked()} className="min-h-16 w-full cursor-pointer rounded-full border-2 border-white text-xl font-bold">{hi ? 'रास्ते में धुआँ है' : 'Smoke on my way'}</button>}
          <a href="tel:112" className="flex min-h-14 items-center justify-center rounded-full border-2 border-white text-lg font-bold">Call 112</a>
        </div>
      </div>
    );
  }
  return (
    <Shell>
      {!token ? (
        <>
          <h1 className="font-display text-4xl font-bold">Fire alerts for your room</h1>
          <label className="block font-semibold">Room
            <select value={room} onChange={(e) => setRoom(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-400 bg-card px-3.5 py-3 text-lg">
              <option value="">Choose</option>
              {ROOMS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <label className="block font-semibold">Language
            <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="mt-1 w-full rounded-lg border border-slate-400 bg-card px-3.5 py-3 text-lg">
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </label>
          <Button className="min-h-16 w-full text-xl" disabled={!room} onClick={() => void join('see')}>Show me alerts</Button>
          <Button className="min-h-16 w-full text-xl" disabled={!room} onClick={() => void join('hear')}>Speak alerts to me</Button>
          {error && <p role="alert" className="font-medium text-red-700 dark:text-red-300">{error}</p>}
        </>
      ) : (
        <>
          <h1 aria-live="polite" className="font-display text-5xl font-bold">
            {!live ? 'Not connected' : view?.alarm && view.safe ? 'You are marked safe' : 'You are covered'}
          </h1>
          {live && clearedAt && !view?.alarm && <p role="status" className="rounded-xl bg-brand-500 p-5 text-xl font-bold text-white">All clear. The hotel says the danger is over.</p>}
          <p className="text-xl">Room {room}. {mode === 'hear' ? 'Alerts will be spoken.' : 'Alerts will be shown.'}</p>
          <p className="text-lg">{live ? 'Leave this page open. If there is smoke, your way out appears by itself.' : 'You will not get hotel alerts until the connection returns.'}</p>
        </>
      )}
    </Shell>
  );
}
