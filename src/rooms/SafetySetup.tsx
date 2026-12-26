import { useState, type FormEvent } from 'react';
import { cleanPlan, savePlan, splitRoute, type SafetyPlan } from '../shared/safety';
import { Button } from './ui';

const field = 'mt-1 w-full rounded-lg border border-slate-400 bg-transparent px-3.5 py-3 text-lg dark:border-slate-600';

export function SafetySetup({ plan, onSaved }: { plan: SafetyPlan; onSaved: (p: SafetyPlan) => void }) {
  const [p, setP] = useState(plan);
  const [route, setRoute] = useState(plan.route.join('\n'));
  const [note, setNote] = useState<string | null>(null);
  const save = (e: FormEvent) => {
    e.preventDefault();
    const next = cleanPlan({ ...p, route: splitRoute(route) });
    if (!next.route.length) return setNote('Add your way out first.');
    if (p.contactPhone && !next.contactPhone) return setNote('Check the phone number.');
    if (!savePlan(next)) return setNote('This phone could not save the plan.');
    onSaved(next);
  };
  return (
    <form onSubmit={save} className="space-y-6">
      <h1 className="font-display text-4xl font-bold">Your way out</h1>
      <p className="text-lg">When you arrive, walk the exit route once with the staff. Save it in your own words.</p>
      <fieldset className="space-y-2">
        <legend className="font-semibold">In an alarm, I want to</legend>
        {(['see', 'hear'] as const).map((m) => (
          <label key={m} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 text-lg">
            <input type="radio" name="mode" className="h-5 w-5" checked={p.mode === m} onChange={() => setP({ ...p, mode: m })} />
            {m === 'see' ? 'See it and feel it' : 'Hear it spoken'}
          </label>
        ))}
      </fieldset>
      <label className="block font-semibold">Steps to the exit
        <textarea rows={5} value={route} onChange={(e) => setRoute(e.target.value)} className={field} aria-describedby="route-tip" />
      </label>
      <p id="route-tip" className="text-slate-600 dark:text-slate-300">One step per line. You can use the microphone on your keyboard. Example: Right from my door. Pass four doors. Stairs on the left.</p>
      <label className="block font-semibold">Hotel and room
        <input value={p.place} maxLength={80} onChange={(e) => setP({ ...p, place: e.target.value })} className={field} />
      </label>
      <label className="block font-semibold">Contact name
        <input value={p.contactName} maxLength={40} onChange={(e) => setP({ ...p, contactName: e.target.value })} className={field} />
      </label>
      <label className="block font-semibold">Contact phone
        <input type="tel" value={p.contactPhone} onChange={(e) => setP({ ...p, contactPhone: e.target.value })} className={field} />
      </label>
      <p className="text-slate-600 dark:text-slate-300">This stays on your phone. Your hotel and room are sent only if you ask for help or do not answer after an alarm.</p>
      {note && <p role="alert" className="text-lg font-medium text-red-700 dark:text-red-300">{note}</p>}
      <Button type="submit" className="min-h-16 w-full text-xl">Save my way out</Button>
    </form>
  );
}
