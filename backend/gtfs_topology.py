"""Convert a GTFS ZIP to validated static topology; never infer service availability."""
import argparse
import csv
import io
import json
import math
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

def compile_feed(path):
    with ZipFile(path) as z:
        def rows(name):
            info = z.getinfo(name + ".txt")
            if info.file_size > 150_000_000:
                raise ValueError("Oversized GTFS table: " + name)
            with z.open(info) as f:
                return list(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", newline="")))
        stops = {}
        for r in rows("stops"):
            key = r["stop_id"]
            if not key or key in stops:
                raise ValueError("Invalid or duplicate stop ID")
            if r.get("location_type", "") not in ("", "0"):
                continue
            lat, lon = float(r["stop_lat"]), float(r["stop_lon"])
            if not (math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180):
                raise ValueError("Invalid stop coordinates")
            stops[key] = {"name": r["stop_name"], "lat": lat, "lon": lon}
        routes = {}
        for r in rows("routes"):
            key = r["route_id"]
            if not key or key in routes:
                raise ValueError("Invalid route ID")
            routes[key] = {"name": r.get("route_short_name") or r.get("route_long_name") or key}
        trips = {}
        for r in rows("trips"):
            key = r["trip_id"]
            if not key or key in trips or r["route_id"] not in routes:
                raise ValueError("Invalid trip reference")
            trips[key] = (r["route_id"], r.get("direction_id", ""), r.get("trip_headsign", ""))
        seq = defaultdict(list)
        for r in rows("stop_times"):
            if r["trip_id"] not in trips or r["stop_id"] not in stops:
                raise ValueError("Unknown trip or stop reference")
            seq[r["trip_id"]].append((int(r["stop_sequence"]), r["stop_id"], r.get("pickup_type", ""), r.get("drop_off_type", "")))
        patterns = {}
        for trip, items in seq.items():
            items.sort()
            if len({x[0] for x in items}) != len(items):
                raise ValueError("Duplicate stop sequence")
            if len(items) < 2:
                continue
            route, direction, headsign = trips[trip]
            calls = tuple((s, pickup, dropoff) for _, s, pickup, dropoff in items)
            patterns[(route, direction, headsign, calls)] = {"route": route, "direction": direction, "headsign": headsign, "calls": [{"id": s, "board": p in ("", "0"), "alight": d in ("", "0")} for s,p,d in calls]}
        if not stops or not patterns:
            raise ValueError("Empty routable feed")
        return {"stops": stops, "routes": routes, "patterns": list(patterns.values()), "scope": "static topology only; calendars, times and shapes not imported"}

def direct_candidates(feed, origin, destination):
    if origin == destination or origin not in feed["stops"] or destination not in feed["stops"]:
        return []
    result = []
    for p in feed["patterns"]:
        calls = p["calls"]
        for i, a in enumerate(calls):
            if a["id"] != origin or not a["board"]:
                continue
            for j in range(i + 1, len(calls)):
                if calls[j]["id"] == destination and calls[j]["alight"]:
                    result.append({"route": p["route"], "headsign": p["headsign"], "stops": [c["id"] for c in calls[i:j+1]]})
                    break
    return sorted(result, key=lambda r: len(r["stops"]))

def transfer_candidates(feed, origin, destination):
    """Find up to one transfer at the exact same GTFS stop ID."""
    if origin == destination or origin not in feed["stops"] or destination not in feed["stops"]:
        return []
    first, second = defaultdict(list), defaultdict(list)
    for p in feed["patterns"]:
        calls = p["calls"]
        for i, call in enumerate(calls):
            if call["id"] == origin and call["board"]:
                for j in range(i + 1, len(calls)):
                    end = calls[j]
                    if end["alight"] and end["id"] not in (origin, destination):
                        first[end["id"]].append({"route": p["route"], "headsign": p["headsign"], "stops": [c["id"] for c in calls[i:j+1]]})
            if call["id"] == destination and call["alight"]:
                for j in range(i):
                    start = calls[j]
                    if start["board"] and start["id"] not in (origin, destination):
                        second[start["id"]].append({"route": p["route"], "headsign": p["headsign"], "stops": [c["id"] for c in calls[j:i+1]]})
    results = []
    for stop in first.keys() & second.keys():
        left = sorted(first[stop], key=lambda x: len(x["stops"]))[:5]
        right = sorted(second[stop], key=lambda x: len(x["stops"]))[:5]
        for a in left:
            for b in right:
                if a["route"] == b["route"]:
                    continue
                if set(a["stops"][:-1]) & set(b["stops"][1:]):
                    continue
                results.append({"transfer": stop, "legs": [a, b]})
    results.sort(key=lambda r: (sum(len(l["stops"]) for l in r["legs"]), r["transfer"], tuple(l["route"] for l in r["legs"])))
    unique = {}
    for r in results:
        key = (r["transfer"], tuple((l["route"], tuple(l["stops"])) for l in r["legs"]))
        unique.setdefault(key, r)
    return list(unique.values())[:10]


def station_points(feed, ids):
    return [{"id": i, **feed["stops"][i]} for i in ids if i in feed["stops"]]

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("zip", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    data = compile_feed(args.zip)
    args.output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("Stops:", len(data["stops"]), "Routes:", len(data["routes"]), "Patterns:", len(data["patterns"]))
