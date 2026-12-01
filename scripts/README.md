# Calendar build

Edit event records in `js/calendar-events.js`. Keep each event ID unchanged when rescheduling or correcting an existing event. The homepage, Calendar page, and feed generator use those records.

After an event edit, run `node scripts/build-calendar-feed.cjs` from the repository root and commit the updated `calendar.ics` along with the event change. The checked-in file also serves as a fallback when GitHub Pages publishes directly from the branch. Pull request builds reject a stale file.

Use 24-hour Eastern local time for confirmed `startTime` and `endTime` values. Date-only events use inclusive dates in the source. The generator converts the ending date to an exclusive iCalendar date. Leave the time fields unset when the schedule is undetermined and omit `endTime` when a timed event has no confirmed end.

Use **GitHub Actions** as the Pages source and enable **Enforce HTTPS** in repository settings. The Pages workflow regenerates and validates the feed, deploys the site, and compares the public HTTPS calendar response with the generated artifact.
