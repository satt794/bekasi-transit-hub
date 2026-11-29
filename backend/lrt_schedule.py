"""Read official LRT station timetable tables without inferring directions."""
from html.parser import HTMLParser
from urllib.request import urlopen
from datetime import datetime, timezone
from threading import Lock
from time import monotonic
import re

SOURCE = "https://lrtjabodebek.kai.id/jadwal-keberangkatan"
CAPTION = re.compile(r"jam keberangkatan hari (biasa|libur) stasiun (.+)", re.I)
CLOCK = re.compile(r"(?<!\d)(?:[01]\d|2[0-3]):[0-5]\d(?!\d)")

class Tables(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.table = None
        self.part = None
        self.results = {}
    def handle_starttag(self, tag, attrs):
        if tag == "table":
            self.table = {"caption": [], "cells": []}
        elif self.table is not None and tag in ("caption", "td"):
            self.part = tag
    def handle_data(self, data):
        if self.table is not None and self.part:
            self.table["caption" if self.part == "caption" else "cells"].append(data)
    def handle_endtag(self, tag):
        if tag == self.part:
            self.part = None
        if tag == "table" and self.table is not None:
            match = CAPTION.fullmatch(" ".join(" ".join(self.table["caption"]).split()))
            if match:
                day, name = match.groups()
                times = sorted(set(CLOCK.findall(" ".join(self.table["cells"]))))
                if not times:
                    raise ValueError("Empty timetable: " + name)
                days = self.results.setdefault(name, {})
                if day.lower() in days:
                    raise ValueError("Duplicate timetable: " + name)
                days[day.lower()] = times
            self.table = None
            self.part = None

def parse_schedule(html):
    parser = Tables()
    parser.feed(html)
    if not parser.results or any(set(d) != {"biasa", "libur"} for d in parser.results.values()):
        raise ValueError("Incomplete operator timetable")
    return parser.results

_lock = Lock()
_cached = None
_expires = 0.0

def get_schedule():
    global _cached, _expires
    with _lock:
        if _cached is not None and monotonic() < _expires:
            return _cached
        with urlopen(SOURCE, timeout=8) as response:
            if response.geturl() != SOURCE:
                raise ValueError("Unexpected timetable redirect")
            data = response.read(5_000_001)
            if len(data) > 5_000_000:
                raise ValueError("Timetable too large")
        stations = parse_schedule(data.decode("utf-8"))
        _cached = {"source": SOURCE, "retrieved_at": datetime.now(timezone.utc).isoformat(),
                   "stations": stations, "scope": "published timetable; directions and disruptions not provided"}
        _expires = monotonic() + 900
        return _cached
