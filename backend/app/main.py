"""Entry point FastAPI.

Jalankan lokal:
    uv run uvicorn app.main:app --reload --port 8000
Dokumentasi interaktif: http://localhost:8000/docs
"""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import FastAPI, HTTPException, Path, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import __version__
from app.config import settings
from app.models import (
    DeparturesResponse,
    HealthResponse,
    ProviderStatus,
    StationBusIntegration,
    StationsResponse,
    StationTransitHubResponse,
    TimetableResponse,
    TrainRouteResponse,
    TransjakartaResponse,
    TripsResponse,
)
from app.scrapers import build_providers
from app.services.transit import (
    AllProvidersFailed,
    StationNotFound,
    TrainNotFound,
    TransitService,
    now_wib,
)
from app.transjakarta import STATION_INTEGRATIONS, TRANSJAKARTA_ROUTES

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

StationId = Annotated[
    str, Path(pattern=r"^[A-Za-z0-9]{1,6}$", description="Kode stasiun, mis. BKS")
]


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    providers = build_providers()
    app.state.service = TransitService(providers)
    logging.getLogger(__name__).info("provider aktif: %s", [p.name for p in providers if p.enabled])
    yield
    for provider in providers:
        await provider.aclose()


app = FastAPI(
    title="Bekasi Transit API",
    version=__version__,
    summary="Jadwal KRL real-time untuk stasiun-stasiun di wilayah Bekasi.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET"],
    allow_headers=["*"],
)


def service(request: Request) -> TransitService:
    if not hasattr(request.app.state, "service") or request.app.state.service is None:
        providers = build_providers()
        request.app.state.service = TransitService(providers)
    return request.app.state.service


@app.exception_handler(AllProvidersFailed)
async def _providers_failed(_: Request, exc: AllProvidersFailed) -> JSONResponse:
    return JSONResponse(
        status_code=503,
        content={
            "detail": "Semua sumber data sedang tidak tersedia.",
            "attempts": [a.model_dump() for a in exc.attempts],
        },
    )


@app.exception_handler(StationNotFound)
async def _station_not_found(_: Request, exc: StationNotFound) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": f"Stasiun '{exc}' tidak dikenal."})


@app.exception_handler(TrainNotFound)
async def _train_not_found(_: Request, exc: TrainNotFound) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": f"Kereta '{exc}' tidak ditemukan."})


@app.get("/", tags=["meta"])
@app.get("/api/index", tags=["meta"])
@app.get("/api/index.py", tags=["meta"])
async def root() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "Bekasi Transit Hub API",
        "version": __version__,
        "docs": "/docs",
        "health": "/api/health",
        "stations": "/api/stations",
    }


@app.get("/api/health", response_model=HealthResponse, tags=["meta"])
async def health(request: Request) -> HealthResponse:
    return HealthResponse(
        status="ok",
        version=__version__,
        time=now_wib(),
        providers=[
            ProviderStatus(name=p.name, enabled=p.enabled, description=p.description)
            for p in service(request).providers
        ],
    )


@app.get("/api/stations", response_model=StationsResponse, tags=["stations"])
async def stations(request: Request) -> StationsResponse:
    return await service(request).list_stations()


@app.get(
    "/api/stations/{station_id}/departures",
    response_model=DeparturesResponse,
    tags=["stations"],
)
async def departures(
    request: Request,
    station_id: StationId,
    limit: Annotated[int, Query(ge=1, le=30)] = 8,
    include_non_passenger: bool = False,
) -> DeparturesResponse:
    """Keberangkatan berikutnya, dipisah arah Jakarta dan arah Cikarang."""
    return await service(request).departures(
        station_id, limit=limit, include_non_passenger=include_non_passenger
    )


@app.get(
    "/api/stations/{station_id}/timetable",
    response_model=TimetableResponse,
    tags=["stations"],
)
async def timetable(request: Request, station_id: StationId) -> TimetableResponse:
    """Jadwal lengkap satu hari operasional (03:00–03:00 WIB)."""
    return await service(request).timetable(station_id)


@app.get("/api/trains/{train_id}/route", response_model=TrainRouteResponse, tags=["trains"])
async def train_route(
    request: Request,
    train_id: Annotated[str, Path(pattern=r"^[A-Za-z0-9-]{1,12}$")],
) -> TrainRouteResponse:
    """Daftar pemberhentian satu perjalanan beserta posisi relatif terhadap waktu sekarang."""
    return await service(request).route(train_id)


@app.get("/api/trips", response_model=TripsResponse, tags=["trips"])
async def trips(
    request: Request,
    origin: Annotated[str, Query(alias="from", pattern=r"^[A-Za-z0-9]{1,6}$")],
    destination: Annotated[str, Query(alias="to", pattern=r"^[A-Za-z0-9]{1,6}$")],
    limit: Annotated[int, Query(ge=1, le=30)] = 10,
) -> TripsResponse:
    """Kereta langsung (tanpa transit) dari stasiun asal ke tujuan."""
    try:
        return await service(request).trips(origin, destination, limit=limit)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.get("/api/transjakarta/routes", response_model=TransjakartaResponse, tags=["transjakarta"])
async def transjakarta_routes() -> TransjakartaResponse:
    """Daftar rute Transjakarta & Trans Patriot penghubung koridor Bekasi."""
    return TransjakartaResponse(
        generated_at=now_wib(),
        routes=TRANSJAKARTA_ROUTES,
        total_routes=len(TRANSJAKARTA_ROUTES),
    )


@app.get(
    "/api/stations/{station_id}/transjakarta",
    response_model=StationTransitHubResponse,
    tags=["stations", "transjakarta"],
)
async def station_transjakarta(
    request: Request,
    station_id: StationId,
) -> StationTransitHubResponse:
    """Integrasi antarmoda (halte terdekat, panduan transit, & rute bus) di stasiun KRL."""
    station = await service(request).station(station_id)
    integration = STATION_INTEGRATIONS.get(station.id)
    if integration is None:
        integration = StationBusIntegration(
            station_id=station.id,
            station_name=station.name,
            nearest_bus_stop=None,
            distance_m=None,
            walking_time_min=None,
            transfer_guide="Belum ada data integrasi halte terverifikasi untuk stasiun ini.",
            routes=[],
        )
    return StationTransitHubResponse(
        station=station,
        generated_at=now_wib(),
        integration=integration,
    )


# Static, operator-sourced GTFS topology. No remote downloads in requests.
from functools import lru_cache
from pathlib import Path as FilePath
import json
import os
from gtfs_topology import direct_candidates, station_points, transfer_candidates

@lru_cache(maxsize=1)
def _gtfs_snapshot():
    path = FilePath(os.environ.get("TRANSITKITA_GTFS_PATH", str(FilePath(__file__).resolve().parents[1] / "data" / "transjakarta-topology.json")))
    try:
        with path.open(encoding="utf-8") as f:
            data = json.load(f)
        if not all(data.get(k) for k in ("stops", "routes", "patterns")):
            raise ValueError("Incomplete snapshot")
        return data
    except (OSError, ValueError, TypeError):
        raise HTTPException(status_code=503, detail="Dataset GTFS terverifikasi belum tersedia.")

@app.get("/api/gtfs/stops", tags=["transjakarta"])
def gtfs_stops(q: Annotated[str, Query(min_length=2, max_length=100)]):
    feed = _gtfs_snapshot()
    query = q.strip().casefold()
    if len(query) < 2:
        return {"stops": []}
    ids = [i for i, s in feed["stops"].items() if query in s["name"].casefold()][:30]
    return {"stops": station_points(feed, ids)}

@app.get("/api/gtfs/direct", tags=["transjakarta"])
def gtfs_direct(
    origin: Annotated[str, Query(min_length=1, max_length=150)],
    destination: Annotated[str, Query(min_length=1, max_length=150)],
):
    feed = _gtfs_snapshot()
    if origin not in feed["stops"] or destination not in feed["stops"] or origin == destination:
        raise HTTPException(status_code=422, detail="Pilih dua halte berbeda yang terdaftar.")
    candidates = direct_candidates(feed, origin, destination)[:10]
    return {"scope": feed["scope"], "routes": [
        {"route": item["route"], "name": feed["routes"][item["route"]]["name"],
         "headsign": item["headsign"], "points": station_points(feed, item["stops"])}
        for item in candidates
    ]}


@app.get("/api/gtfs/transfer", tags=["transjakarta"])
def gtfs_transfer(
    origin: Annotated[str, Query(min_length=1, max_length=150)],
    destination: Annotated[str, Query(min_length=1, max_length=150)],
):
    feed = _gtfs_snapshot()
    if origin not in feed["stops"] or destination not in feed["stops"] or origin == destination:
        raise HTTPException(status_code=422, detail="Pilih dua halte berbeda yang terdaftar.")
    routes = []
    for item in transfer_candidates(feed, origin, destination):
        routes.append({
            "transfer": station_points(feed, [item["transfer"]])[0],
            "legs": [
                {"route": leg["route"], "name": feed["routes"][leg["route"]]["name"],
                 "headsign": leg["headsign"], "points": station_points(feed, leg["stops"])}
                for leg in item["legs"]
            ],
        })
    return {"scope": "Topologi statis, maksimal satu transit pada ID halte yang sama; bukan jaminan koneksi atau layanan aktif.", "routes": routes}


@app.get("/api/lrt/schedule", tags=["lrt"])
def lrt_schedule():
    from lrt_schedule import get_schedule
    try:
        return get_schedule()
    except (OSError, ValueError) as exc:
        raise HTTPException(status_code=503, detail="Jadwal resmi LRT belum dapat dimuat.") from exc
