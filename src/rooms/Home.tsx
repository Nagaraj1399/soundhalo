import { useState } from 'react';
import { Demo } from './Demo';
import { HotelDesk } from './HotelDesk';
import { HotelGuest } from './HotelGuest';
import { SoloRoom } from './SoloRoom';
import { Button, Card, Shell } from './ui';

export function Home() {
  const [solo, setSolo] = useState(false);
  const q = new URLSearchParams(location.search);
  const code = q.get('hotel');
  if (code && /^[A-Z0-9]{8}$/i.test(code)) {
    const auto = q.get('auto');
    return <HotelGuest code={code} room={q.get('at')} auto={auto === 'see' || auto === 'hear' ? auto : null} />;
  }
  if (q.has('demo')) return <Demo />;
  if (q.has('desk')) return <HotelDesk />;
  if (solo) return <SoloRoom onLeave={() => setSolo(false)} />;
  return (
    <Shell>
      <div className="space-y-4">
        <h1 className="font-display text-5xl font-bold leading-tight">The alarm rings. Know the way out.</h1>
        <p className="text-lg">SoundHalo sends deaf and blind hotel guests a way out that avoids smoke, and shows staff who still needs a person.</p>
      </div>
      <Button className="min-h-16 w-full text-xl" onClick={() => location.assign('/?demo')}>Try the live drill</Button>
      <Card>
        <h2 className="font-display text-xl font-semibold">I work at a hotel</h2>
        <p>Open the fire desk, then put each room’s QR card in the room.</p>
        <Button tone="quiet" onClick={() => location.assign('/?desk')}>Open the fire desk</Button>
      </Card>
      <Card>
        <h2 className="font-display text-xl font-semibold">My hotel does not have this</h2>
        <p>Use one phone alone. It listens for a fire alarm and gives you the way out you saved. It can also show a knock at the door.</p>
        <Button tone="quiet" onClick={() => setSolo(true)}>Use this phone alone</Button>
      </Card>
    </Shell>
  );
}
