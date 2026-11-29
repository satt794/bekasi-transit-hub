"""Prepare a validated operator topology snapshot before packaging the API."""
import hashlib
import json
import os
import tempfile
from pathlib import Path
from urllib.request import urlopen
from gtfs_topology import compile_feed

SOURCE = "https://gtfs.transjakarta.co.id/files/file_gtfs.zip"
LIMIT = 100 * 1024 * 1024

def main():
    target = Path(__file__).resolve().parent / "data" / "transjakarta-topology.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        archive = Path(folder) / "source.zip"
        digest = hashlib.sha256()
        size = 0
        with urlopen(SOURCE, timeout=45) as response, archive.open("wb") as out:
            if not response.geturl().startswith("https://"):
                raise ValueError("Insecure GTFS redirect")
            while chunk := response.read(1024 * 1024):
                size += len(chunk)
                if size > LIMIT:
                    raise ValueError("GTFS download exceeds limit")
                digest.update(chunk)
                out.write(chunk)
        feed = compile_feed(archive)
        feed["source"] = SOURCE
        feed["source_sha256"] = digest.hexdigest()
        temporary = target.with_suffix(".tmp")
        temporary.write_text(json.dumps(feed, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        os.replace(temporary, target)
        print(f"Prepared {len(feed['stops'])} stops, {len(feed['routes'])} routes: {digest.hexdigest()}")

if __name__ == "__main__":
    main()
