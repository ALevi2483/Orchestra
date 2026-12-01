const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { events, groupName } = require("../js/calendar-events.js");

const domain = readFileSync(join(__dirname, "../CNAME"), "utf8").trim();
const site = `https://${domain}`;
const stamp = utcStamp(new Date());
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

function easternStart(date, time) {
  const localClock = `${date}T${time}:00`;
  // Use the offset on the event date so summer and winter times both convert correctly.
  const offset = eastern.formatToParts(new Date(`${localClock}Z`))
    .find(part => part.type === "timeZoneName").value.slice(3);
  return utcStamp(new Date(localClock + offset));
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
    ? [`DTSTART:${easternStart(event.d, event.startTime)}`]
    : [`DTSTART;VALUE=DATE:${dateStamp(event.d)}`, `DTEND;VALUE=DATE:${dateStamp(nextDay(end))}`];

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
writeFileSync(process.argv[2] || "calendar.ics", lines.map(fold).join("\r\n") + "\r\n");
