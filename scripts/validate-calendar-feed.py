import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

from icalendar import Calendar


def validate(path):
    data = Path(path).read_bytes()
    data.decode("utf-8", errors="strict")
    assert data.startswith(b"BEGIN:VCALENDAR\r\n"), f"{path}: missing header or unexpected BOM"
    assert data.endswith(b"END:VCALENDAR\r\n"), f"{path}: missing footer"
    for line in data.split(b"\r\n"):
        assert len(line) <= 75 and not re.search(rb"[\x00-\x1f\x7f]", line), f"{path}: invalid content line"

    calendar = Calendar.from_ical(data)
    assert not calendar.errors and calendar["VERSION"] == "2.0" and calendar["PRODID"]
    seen = set()
    for event in calendar.walk("VEVENT"):
        assert not event.errors, event.errors
        uid = str(event["UID"])
        assert uid and uid not in seen, f"{path}: empty or duplicate UID {uid}"
        seen.add(uid)
        assert event["SUMMARY"] and event["URL"]
        assert event.decoded("DTSTAMP").utcoffset() == timedelta(0)
        start = event.decoded("DTSTART")
        if isinstance(start, datetime):
            assert start.utcoffset() == timedelta(0)
        if "DTEND" in event:
            end = event.decoded("DTEND")
            assert type(start) is type(end) and end > start
            if isinstance(end, datetime):
                assert end.utcoffset() == timedelta(0)
        else:
            assert isinstance(start, datetime), f"{path}: missing all-day end date for {uid}"
    print(f"{path}: validated {len(seen)} events")


for filename in sys.argv[1:]:
    validate(filename)
