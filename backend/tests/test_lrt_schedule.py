import pytest
from lrt_schedule import parse_schedule

def table(day, name, times):
    return f"<table><caption>Jam keberangkatan hari {day} stasiun {name}</caption><tr><th>Jam keberangkatan</th></tr><tr><td>{times}</td></tr></table>"

def test_parse_official_station_captions():
    html = table("Biasa", "Bekasi Barat", "06:45 05:30 06:45") + table("Libur", "Bekasi Barat", "07:00")
    assert parse_schedule(html) == {"Bekasi Barat": {"biasa": ["05:30","06:45"], "libur": ["07:00"]}}

@pytest.mark.parametrize("html", [
    "<table><caption>Unrelated</caption><tr><td>08:00</td></tr></table>",
    table("Biasa", "A", "06:00"),
    table("Biasa", "A", "99:99") + table("Libur", "A", "06:00"),
    table("Biasa", "A", "06:00") * 2 + table("Libur", "A", "07:00"),
])
def test_reject_incomplete_or_invalid_schedule(html):
    with pytest.raises(ValueError):
        parse_schedule(html)

def test_api_unavailable(monkeypatch):
    import lrt_schedule
    from app.main import app
    from fastapi.testclient import TestClient
    def unavailable():
        raise OSError("upstream unavailable")
    monkeypatch.setattr(lrt_schedule, "get_schedule", unavailable)
    response = TestClient(app).get("/api/lrt/schedule")
    assert response.status_code == 503
