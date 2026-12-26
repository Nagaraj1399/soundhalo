import { useState } from 'react';
import { HotelDesk, type Hotel } from './HotelDesk';
import { Button, Shell } from './ui';

/** The real desk and two real guest screens side by side, so one person can try a whole drill. */
export function Demo() {
  const [hotel, setHotel] = useState<Hotel | null>(null);
  const [error, setError] = useState(false);
  const start = async () => {
    setError(false);
    try {
      const r = await fetch('/api/hotel', { method: 'POST' });
      if (!r.ok) throw new Error();
      setHotel((await r.json()) as Hotel);
    } catch {
      setError(true);
    }
  };
  if (!hotel) {
    return (
      <Shell>
        <h1 className="font-display text-5xl font-bold">Live drill</h1>
        <ol className="list-inside list-decimal space-y-2 text-lg">
          <li>You get a hotel desk and two guest phones.</li>
          <li>Press <b>Stairs A</b> on the map to mark smoke there.</li>
          <li>Watch both phones change. The blind guest’s phone also speaks.</li>
        </ol>
        <Button className="min-h-16 w-full text-xl" onClick={() => void start()}>Start the drill</Button>
        {error && <p role="alert">The drill could not start. Try again.</p>}
      </Shell>
    );
  }
  const phone = (room: string, mode: 'see' | 'hear', who: string) => (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="font-semibold">{who}, room {room}</figcaption>
      <iframe title={`${who}, room ${room}`} allow="autoplay; screen-wake-lock" src={`/?hotel=${hotel.code}&at=${room}&auto=${mode}`} className="h-[760px] w-full rounded-xl border border-line" />
    </figure>
  );
  return (
    <div className="app-ground grid min-h-screen gap-4 p-4 text-slate-900 dark:text-slate-100 xl:grid-cols-[320px_minmax(0,1fr)_320px]">
      <div className="xl:col-start-2 xl:row-start-1"><HotelDesk opened={hotel} /></div>
      <div className="xl:col-start-1 xl:row-start-1">{phone('203', 'see', 'Deaf guest')}</div>
      <div className="xl:col-start-3 xl:row-start-1">{phone('209', 'hear', 'Blind guest')}</div>
    </div>
  );
}
