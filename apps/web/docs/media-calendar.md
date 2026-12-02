# Media Calendar

The `/media/calendar` page lists live streams, updates and regular programming across the Logos network, a port of the calendar at https://blog.logos.co/calendar. The page is [`app/[locale]/media/calendar/page.tsx`](../app/[locale]/media/calendar/page.tsx) (`ROUTES.mediaCalendar`); the calendar itself lives in [`components/sections/events-calendar/`](../components/sections/events-calendar/events-calendar.tsx) and is shared with the Logos Broadcast Network page; the copy comes from [`content/pages/en/media-calendar.json`](../../../content/pages/en/media-calendar.json). The page appears in [`app/sitemap.ts`](../app/sitemap.ts) and in the Explore menu as `Calendar` (`content/site/en/navigation.json`).

## Page structure

The page renders two sections on an `accent-tan` background. `MediaListingIntro` renders the page heading and the `Logos Media` back link; `description` is optional on it and this page leaves it out. The server page reads `getBroadcastEvents()` from the build snapshot and passes the events, `copy`, `details` and `referenceTime` to `MediaEventsCalendar`, which renders `EventsCalendar` with `syncMonthToUrl` and `compact`.

## Shared calendar

The calendar used to sit in `app/[locale]/logos-broadcast-network/_sections/`. It moved to `components/sections/events-calendar/` so the broadcast page and the media calendar can share it.

| File                        | Role                                                                          |
| --------------------------- | ----------------------------------------------------------------------------- |
| `events-calendar.tsx`       | Client component: month state, URL sync, hydration switch, layout             |
| `media-events-calendar.tsx` | Media page wrapper passing build-time events to `EventsCalendar`              |
| `calendar-dates.ts`         | Date helpers: day grid, opening anchor, year options, `?year=&month=` parsing |
| `calendar-days.tsx`         | Desktop `CalendarCell` and mobile `MobileDayCarousel`                         |
| `calendar-controls.tsx`     | `MonthSelect`, `YearSelect`, previous / today / next buttons                  |
| `event-details.tsx`         | Details panel for the selected day                                            |
| `types.ts`                  | `EventsCalendarCopy`, `EventDetailsCopy`                                      |

```ts
interface EventsCalendarProps {
  events: BroadcastEventRow[]
  copy: EventsCalendarCopy
  /** Build time in ms; stands in for "now" until hydration. */
  referenceTime: number
  /** Enables day selection and the details panel. */
  details?: EventDetailsCopy
  /** Mirror the visible month in `?year=&month=`. */
  syncMonthToUrl?: boolean
  /** Drop the section's own vertical padding. */
  compact?: boolean
}

interface EventsCalendarCopy {
  heading?: string
  yearLabel: string
  monthLabel: string
  todayLabel: string
}

interface EventDetailsCopy {
  empty: string
  guest: string
  speakers: string
  notes: string
  links: string
}
```

The broadcast page passes neither `details` nor `syncMonthToUrl`, so it behaves as before: no details panel, and event pills open their links directly. The media calendar has no section heading; the page intro provides it.

## Events data

The media calendar and Broadcast Network page read the [committed snapshot](../lib/data/broadcast-events.snapshot.json) during static export. Every build runs `pnpm sync:broadcast-events --use-snapshot` as part of `build:assets`. That mode validates the reviewed snapshot without a network request, so Vercel, Jenkins and GitHub Actions all build the calendar offline. Without `BROADCAST_EVENTS_SNAPSHOT` it leaves the committed file unchanged. Content sync records the calendar as `reviewed`, reports its capture time and compares its event IDs with the exported calendar.

To update the schedule:

1. Sign in to the [admin-acid calendar](https://admin-acid.logos.co/calendar?tab=list), open the browser's Network panel and reload. For the successful GET requests to `/api/calendar` and `/api/calendar/config`, use **Copy response** and save the JSON bodies outside the repository as `events.json` and `config.json`. The first contains the complete schedule, including notes. The second supplies the current type names.
2. Run `pnpm --filter web sync:broadcast-events --from-admin /absolute/path/events.json /absolute/path/config.json`. The importer replaces the schedule, including additions, edits, cleared notes and deletions, and strips audience metrics. Admin events carry a `typeId`, which the importer maps to a type label and value from `config.json`. It also recognises the two retired types that historical events still use: ID 1 (`Thursday Spaces`) and ID 2 (`Tuesday Circle`). When `config.json` defines one of those IDs, its name wins. The import stops before the snapshot is written if an event has an unknown type ID, an event lacks its `notes` or `links` field (`notes` may be `null` or empty, but must be present), two events share an ID, or either response fails validation.
3. Review the diff in `apps/web/lib/data/broadcast-events.snapshot.json`, especially notes and links intended for publication. Commit the snapshot in a PR, then check the affected dates in its preview. Deployment of that revision publishes the reviewed schedule.

For a complete export already in the website's calendar format, use `--from-file /absolute/path/calendar.json`. Existing snapshots retain their capture time. Raw exports receive an import timestamp. The public feed omits notes unless the caller has build-token access. Operators with that access can run `pnpm --filter web sync:broadcast-events` with no arguments, using `ADMIN_ACID_API_URL` and `ADMIN_ACID_API_AUTHORIZATION`. A failed capture fails the command unless `ALLOW_BROADCAST_EVENTS_FETCH_FAILURE=1` is set.

Site publish archives the staging calendar alongside the press snapshot. Production promotion reuses that artifact. Set `BROADCAST_EVENTS_SNAPSHOT` to an absolute path to build with a selected snapshot: `--use-snapshot` then copies that file over the committed snapshot before the export. A missing file, invalid capture time or invalid event fails the build. A `calendar-updated` dispatch rebuilds staging with its selected revision.

## Opening position and selection

The calendar opens on the month of the nearest upcoming event, with that day selected. When every event is in the past it opens on the most recent event; with no events it opens on today.

With `details` set, every desktop grid cell is a button with `aria-pressed` and clicking one selects the day. Pills become plain labels and their links move to the details panel. On mobile every day in the carousel stays a button with `aria-pressed`, so tapping one keeps keyboard focus on it.

Changing month selects the preferred day when one is given and falls in that month (the Today button passes today), otherwise the first day with events, otherwise the first day of the month.

Day cells show one pill per event title. The details panel lists every event on the day, so two events with the same title both appear.

The year dropdown offers a year either side of today, every year with events, and the year on screen.

## Details panel

The panel renders below the grid on desktop and below the month controls on mobile, with `aria-live="polite"`.

The heading is the selected date, for example `13 October 2026`. Each event, in time order, shows a type pill, the local time with its UTC offset (`10:00 (UTC-7)`, `UTC+5:30`), the topic, then `Guest`, `Speakers`, `Notes` and `Links` rows when present. The time is left out for an event with no start time. A day without events shows the `empty` copy.

## Timezone behaviour

The static HTML contains saved events placed on their UTC dates. The first client render uses the same dates to avoid a hydration mismatch, then the shared calendar places them in the viewer's timezone. The details panel shows viewer-local times.

## URL state

With `syncMonthToUrl`, the visible month is kept in `?year=&month=`, with a one-based month: `?year=2026&month=10` is October 2026.

Changing month or year, or pressing previous, today or next, rewrites the query with `history.replaceState`. No history entry is added. On load, a valid query opens that month and selects its first day with events, read after hydration. Invalid queries are ignored: missing or non-integer values, months outside `1`-`12`, years outside `1900`-`2100`.

## Copy

Section `mediaCalendarCopy` / `mediaCalendar.copy`, from `mediaCalendarCopySectionSchema` in [`packages/content/src/schemas/pages/page-copy-sections.ts`](../../../packages/content/src/schemas/pages/page-copy-sections.ts):

```ts
interface MediaCalendarCopySection {
  componentType: 'mediaCalendarCopy'
  key: string
  heading: string
  backToMedia: string
  calendar: { yearLabel: string; monthLabel: string; todayLabel: string }
  details: {
    empty: string
    guest: string
    speakers: string
    notes: string
    links: string
  }
}
```
