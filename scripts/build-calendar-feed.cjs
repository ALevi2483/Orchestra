const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { events, groupName } = require("../js/calendar-events.js");

const domain = readFileSync(join(__dirname, "../CNAME"), "utf8").trim();
const site = `https://${domain}`;
const [output = "calendar.ics", ...options] = process.argv.slice(2);
const check = options[0] === "--check";
const existing = check ? readFileSync(output, "utf8") : null;
const stamp = check ? existing.match(/\r\nDTSTAMP:(\d{8}T\d{6}Z)\r\n/)?.[1] : utcStamp(new Date());
if (!stamp) throw new Error("The checked-in feed has no valid DTSTAMP.");
const eastern = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  timeZoneName: "longOffset"
});

function utcStamp(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function dateStamp(date) {
  return date.replaceAll("-", "");
}

function nextDay(date) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

function easternOffset(instant) {
  return eastern.formatToParts(instant).find(part => part.type === "timeZoneName").value.slice(3);
}

function easternTime(date, time) {
  const localClock = `${date}T${time}:00`;
  const guess = new Date(`${localClock}Z`);
  const candidate = new Date(localClock + easternOffset(guess));
  const offset = easternOffset(candidate);
  const instant = new Date(localClock + offset);
  if (easternOffset(instant) !== offset) {
    throw new Error(`Nonexistent Eastern wall time: ${localClock}`);
  }
  return utcStamp(instant);
}

function escapeText(value) {
  return value.replaceAll("\\", "\\\\").replace(/\r\n|\r|\n/g, "\\n")
    .replaceAll(";", "\\;").replaceAll(",", "\\,");
}

function fold(line) {
  let result = "";
  let bytes = 0;

  for (const character of line) {
    const size = Buffer.byteLength(character);
    if (bytes + size > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += character;
    bytes += size;
  }

  return result;
}

const lines = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "PRODID:-//Western Branch Orchestras//Orchestra Calendar//EN",
  "CALSCALE:GREGORIAN",
  "X-WR-CALNAME:Western Branch Orchestras"
];

for (const event of events) {
  const url = `${site}/calendar.html#${encodeURIComponent(event.id)}`;
  const end = event.to || event.d;
  const start = event.startTime && end === event.d
    ? [`DTSTART:${easternTime(event.d, event.startTime)}`]
    : [`DTSTART;VALUE=DATE:${dateStamp(event.d)}`, `DTEND;VALUE=DATE:${dateStamp(nextDay(end))}`];
  if (event.endTime) start.push(`DTEND:${easternTime(end, event.endTime)}`);

  lines.push(
    "BEGIN:VEVENT",
    `UID:${event.id}@${domain}`,
    `DTSTAMP:${stamp}`,
    ...start,
    `SUMMARY:${escapeText(`${groupName(event)}: ${event.t}`)}`,
    `DESCRIPTION:${escapeText(`${event.short}\n${url}`)}`,
    `URL:${url}`,
    "END:VEVENT"
  );
}

lines.push("END:VCALENDAR");
const feed = lines.map(fold).join("\r\n") + "\r\n";
if (check) {
  if (existing !== feed) {
    throw new Error("calendar.ics is stale. Run node scripts/build-calendar-feed.cjs and commit the result.");
  }
} else {
  writeFileSync(output, feed, "utf8");
}
