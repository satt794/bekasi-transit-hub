import pytest
from zipfile import ZipFile
from gtfs_topology import compile_feed, direct_candidates, station_points

def fixture(tmp_path, stop_times=None, stops=None):
    path = tmp_path / "feed.zip"
    with ZipFile(path, "w") as z:
        z.writestr("stops.txt", stops or "stop_id,stop_name,stop_lat,stop_lon\nA,Alpha,-6.2,106.8\nB,Beta,-6.3,106.9\nC,Gamma,-6.4,107.0\n")
        z.writestr("routes.txt", "route_id,route_short_name\nR,Test route\n")
        z.writestr("trips.txt", "route_id,trip_id,direction_id,trip_headsign\nR,T,0,Gamma\n")
        z.writestr("stop_times.txt", stop_times or "trip_id,stop_id,stop_sequence,pickup_type,drop_off_type\nT,C,3,1,0\nT,A,1,0,1\nT,B,2,0,1\n")
    return path

def test_order_and_direction(tmp_path):
    feed = compile_feed(fixture(tmp_path))
    assert direct_candidates(feed,"A","C") == [{"route":"R","headsign":"Gamma","stops":["A","B","C"]}]
    assert direct_candidates(feed,"C","A") == []
    assert direct_candidates(feed,"A","B") == []
    assert direct_candidates(feed,"A","A") == []
    assert direct_candidates(feed,"A","missing") == []

def test_coordinates(tmp_path):
    feed = compile_feed(fixture(tmp_path))
    assert station_points(feed,["B","missing","A"]) == [
        {"id":"B","name":"Beta","lat":-6.3,"lon":106.9},
        {"id":"A","name":"Alpha","lat":-6.2,"lon":106.8}]
    assert "static topology only" in feed["scope"]

@pytest.mark.parametrize("rows",[
    "trip_id,stop_id,stop_sequence\nT,A,1\nT,C,1\n",
    "trip_id,stop_id,stop_sequence\nT,A,1\nT,UNKNOWN,2\n",
    "trip_id,stop_id,stop_sequence\nUNKNOWN,A,1\nT,C,2\n",
])
def test_invalid_references(tmp_path, rows):
    with pytest.raises(ValueError):
        compile_feed(fixture(tmp_path,stop_times=rows))

def test_invalid_coordinate(tmp_path):
    with pytest.raises(ValueError):
        compile_feed(fixture(tmp_path,stops="stop_id,stop_name,stop_lat,stop_lon\nA,Alpha,NaN,106.8\n"))


def test_gtfs_api_with_snapshot(tmp_path, monkeypatch):
    import json
    from fastapi.testclient import TestClient
    from app.main import app, _gtfs_snapshot
    snapshot = tmp_path / "topology.json"
    snapshot.write_text(json.dumps(compile_feed(fixture(tmp_path))), encoding="utf-8")
    monkeypatch.setenv("TRANSITKITA_GTFS_PATH", str(snapshot))
    _gtfs_snapshot.cache_clear()
    try:
        client = TestClient(app)
        res = client.get("/api/gtfs/stops", params={"q":"ALP"})
        assert res.status_code == 200
        assert res.json()["stops"] == [{"id":"A","name":"Alpha","lat":-6.2,"lon":106.8}]
        assert client.get("/api/gtfs/stops", params={"q":"a"}).status_code == 422
        res = client.get("/api/gtfs/direct", params={"origin":"A","destination":"C"})
        assert res.status_code == 200
        route = res.json()["routes"][0]
        assert route["name"] == "Test route"
        assert route["headsign"] == "Gamma"
        assert [p["id"] for p in route["points"]] == ["A","B","C"]
        assert client.get("/api/gtfs/direct", params={"origin":"C","destination":"A"}).json()["routes"] == []
        assert client.get("/api/gtfs/direct", params={"origin":"A","destination":"A"}).status_code == 422
        assert client.get("/api/gtfs/direct", params={"origin":"A","destination":"unknown"}).status_code == 422
    finally:
        _gtfs_snapshot.cache_clear()

def test_gtfs_api_missing_snapshot(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import app, _gtfs_snapshot
    monkeypatch.setenv("TRANSITKITA_GTFS_PATH", str(tmp_path / "missing.json"))
    _gtfs_snapshot.cache_clear()
    try:
        client = TestClient(app)
        assert client.get("/api/gtfs/stops", params={"q":"Alpha"}).status_code == 503
        assert client.get("/api/gtfs/direct", params={"origin":"A","destination":"C"}).status_code == 503
    finally:
        _gtfs_snapshot.cache_clear()


def test_transfer_candidates_and_api(tmp_path, monkeypatch):
    import json
    from fastapi.testclient import TestClient
    from app.main import app, _gtfs_snapshot
    from gtfs_topology import transfer_candidates
    feed = {
        "stops": {s: {"name": s, "lat": -6.2, "lon": 106.8} for s in ("A", "B", "C", "D")},
        "routes": {"R1": {"name": "Bus 1"}, "R2": {"name": "Bus 2"}},
        "patterns": [
            {"route": "R1", "headsign": "B", "calls": [
                {"id": "A", "board": True, "alight": False},
                {"id": "B", "board": False, "alight": True}]},
            {"route": "R2", "headsign": "D", "calls": [
                {"id": "B", "board": True, "alight": False},
                {"id": "C", "board": True, "alight": True},
                {"id": "D", "board": False, "alight": True}]}
        ],
        "scope": "static topology only"
    }
    routes = transfer_candidates(feed, "A", "D")
    assert len(routes) == 1
    assert routes[0]["transfer"] == "B"
    assert [l["stops"] for l in routes[0]["legs"]] == [["A", "B"], ["B", "C", "D"]]
    assert transfer_candidates(feed, "D", "A") == []
    assert transfer_candidates(feed, "A", "A") == []
    assert transfer_candidates(feed, "A", "unknown") == []
    snapshot = tmp_path / "topology.json"
    snapshot.write_text(json.dumps(feed), encoding="utf-8")
    monkeypatch.setenv("TRANSITKITA_GTFS_PATH", str(snapshot))
    _gtfs_snapshot.cache_clear()
    try:
        client = TestClient(app)
        res = client.get("/api/gtfs/transfer", params={"origin":"A","destination":"D"})
        assert res.status_code == 200
        route = res.json()["routes"][0]
        assert route["transfer"]["id"] == "B"
        assert route["legs"][0]["points"][-1]["id"] == route["legs"][1]["points"][0]["id"]
        assert client.get("/api/gtfs/transfer", params={"origin":"D","destination":"A"}).json()["routes"] == []
        assert client.get("/api/gtfs/transfer", params={"origin":"A","destination":"A"}).status_code == 422
    finally:
        _gtfs_snapshot.cache_clear()
    feed["patterns"][1]["calls"][0]["board"] = False
    assert transfer_candidates(feed, "A", "D") == []
