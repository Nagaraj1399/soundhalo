# SoundHalo

**The alarm rings. Know the way out.** SoundHalo sends deaf and blind hotel guests a route that avoids smoke, and shows staff who still needs a person.

> A prototype for Goa Buildathon '27 by team Prompt-ly & Furious. It adds to fire alarms and trained staff. It does not replace them.

## Try it in one minute

1. Open the app and press **Try the live drill**, then **Start the drill**.
2. Press **Stairs A** on the map. Both guest phones change, and one speaks.
3. Press **Smoke on my way** on a phone, send a named helper from the desk, then press **All clear** to see the drill report.

## What it does

| | Deaf guest | Blind guest |
|---|---|---|
| Alert | Red screen, slow flash, vibration on Android, low 520 Hz tone | Low tone, then speech |
| Way out | Large steps | The same steps, spoken on repeat |
| Smoke on the way | One tap gives another way, or "Stay inside" | Same tap, and the new way is spoken |
| Help | "Ravi is coming to help you" | Spoken |

Staff get a live floor map, a rescue list with each guest's need, an event log and a drill report. Alerts are in English and Hindi.

**One phone alone:** in a hotel without the desk, a guest saves their own way out. The phone listens for a fire alarm with YAMNet, on the phone itself, and shows or speaks the saved steps.

## How it works

```
Camera still ─► Gemini ─┐
                        ├─► smoke event ─► route engine ─► guest phones and staff desk
Staff mark the map ─────┘                      └─► SQLite log
```

- **AI looks, code decides.** Gemini only answers whether a picture shows smoke or fire. Two yes answers in a row raise the alert. The exit is chosen by plain, tested code.
- **Route engine** (`src/shared/building.ts`): breadth-first search over corridor sections without smoke. A test covers 12 rooms with all 256 mixes of smoke.
- **Live updates:** server-sent events. The guest screen says so if the connection is lost.

## Run it

Needs Node 22.13 or newer.

```bash
npm install
npm test
npm run dev                                 # http://localhost:3000
npm run build && NODE_ENV=production npm start
```

Copy `.env.example` to `.env`. Everything except camera AI and door speech works without a key; those two need `GEMINI_API_KEY`. Keys stay on the server.

Run one server instance. Open desks are held in its memory, and a restart closes them.

## Privacy

- Camera pictures go to Google Gemini only while staff have the camera on. This server does not store them.
- No guest names are asked for. The desk sees room number and whether the guest reads or listens.
- Alarm listening in one-phone mode stays on the phone.

## What is not proven yet

- Camera AI has not been tested with real smoke, and we have not measured false alarms.
- No tests yet with deaf or blind people, real alarms or a real building. The map is one sample floor.
- A phone page must stay open. It may not wake a sleeping deaf guest, and iPhone browsers do not vibrate.
- The route starts at the room door. It does not track the guest.
- Anyone with a room's QR link can join as that room.

## Code map

| Path | Purpose |
|---|---|
| `src/shared/building.ts` | Floor graph, routes, English and Hindi steps |
| `server/hotel.ts` | Desk, live streams, rescue status, camera check, log |
| `src/rooms/HotelDesk.tsx`, `HotelGuest.tsx`, `Demo.tsx` | Staff, guest and one-click drill screens |
| `src/rooms/SoloRoom.tsx`, `src/shared/safety.ts` | One phone alone |
| `server/conversation.ts` | What a visitor at the door is saying |
