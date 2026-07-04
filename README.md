# Event Countdown

**Hands-free event countdown for Even Realities G2**

Keep the days that matter always in view. Event Countdown shows how long until
(or since) your exams, deadlines, trips, birthdays and more — right on your G2
smart glasses, fully offline. Create and edit events entirely on the glasses
with tap and scroll; no phone, no typing.

## Full Description

Event Countdown is a glanceable countdown app for the Even Realities G2 AR smart
glasses.

- **Multiple events** — browse them with a scroll; each shows its date and the
  days remaining (or days elapsed if it has passed)
- **On-glasses editor** — build an event with only tap and scroll: pick a preset
  name, then set year / month / day with the scroll wheel
- Automatic leap-year and month-length handling (no invalid dates)
- Events are saved and persist across sessions (localStorage)
- Fully bilingual interface (English / 日本語)
- Completely offline — zero network permissions required
- Optimized for the 576×288 G2 display

### Usage on G2

**List view**
- **Scroll (up/down)** — Move between saved events and the "＋ Add new" slot.
- **Tap** — Edit the selected event, or create a new one on the Add slot.
- **Double tap** — Exit the app.

**Editor view**
- **Scroll (up/down)** — Change the value of the highlighted (▶) field
  (name / year / month / day).
- **Tap** — Move to the next field; on the **[Save]** row, tap saves and
  returns to the list.
- **Double tap** — Cancel back to the list. On the Save row of an existing
  event, double tap **deletes** that event.

Event names are chosen from a preset list (Event, Exam, Deadline, Trip,
Birthday, Anniversary, Payday, Meeting, Release, Holiday), because the G2 has no
text input. Edit `NAME_PRESETS` in [src/main.ts](src/main.ts) to customize them.

## Project Structure

```
EVEN_G2_countdown/
├── README.md
├── app.json                 # Even Hub manifest (package_id: com.tenyyprn.countdown)
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
├── src/
│   └── main.ts              # List + editor state machine, date math, G2 HUD
└── dist/                    # Build output
```

## Development

```bash
cd EVEN_G2_countdown

npm run dev          # Vite dev server on port 5173
npm run build        # tsc + vite build
npm run pack         # evenhub pack app.json dist -o countdown.ehpk
npm run simulator    # evenhub-simulator http://localhost:5173
```

**Notes**:
- Day differences are computed on calendar-day boundaries in local time, so
  "days left" flips exactly at midnight.
- G2 has no long-press or text input, so all editing is tap + scroll only.
- Completely offline — no proxy server required.

## Future Enhancements

- Hour/minute precision for same-day events
- Custom event colors / icons
- Sort events by nearest date
- Repeat/annual events (birthdays roll over automatically)

## License

MIT (same as the parent EVEN_G2 projects)
# EVEN_G2_countdown
