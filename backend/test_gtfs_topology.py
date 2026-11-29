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
