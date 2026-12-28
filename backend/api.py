from pathlib import Path
from threading import Lock
import platform
from typing import Literal

import fastapi
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator
from .data import parse_log, parse_csv, generate, valid_ip, parse_timestamp, iso
from .algorithms import threshold_percent
from .analysis import analyze, benchmark

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "frontend" / "dist"
app = FastAPI(
    title="GraphLab | NASP",
    version="2.0.0",
    description="Offline analiza autentifikacijskih zapisa; grafovska sličnost nije dokaz napada.",
)
work_lock = Lock()


@app.middleware("http")
async def request_size(request: Request, call_next):
    length = request.headers.get("content-length")
    if length and length.isdecimal() and int(length) > 25 * 1024 * 1024:
        return JSONResponse({"error": "Zahtjev prelazi 25 MB."}, status_code=413)
    return await call_next(request)


class Event(BaseModel):
    timestamp: str
    ip_address: str = Field(max_length=64)
    username: str = Field(min_length=1, max_length=512)
    login_status: Literal["FAILED", "SUCCESS"]
    event_count: int = Field(default=1, ge=1, le=1_000_000)
    source_line: int | None = Field(default=None, ge=1)
    event_type: str | None = None
    process_id: str | None = None
    parse_note: str | None = None

    @field_validator("ip_address")
    @classmethod
    def ip(cls, value):
        if not valid_ip(value):
            raise ValueError("Nevalidna IP adresa.")
        return value

    @field_validator("timestamp")
    @classmethod
    def timestamp_utc(cls, value):
        return iso(parse_timestamp(value))

    @field_validator("username")
    @classmethod
    def nonblank(cls, value):
        if not value.strip():
            raise ValueError("Prazno korisničko ime.")
        return value


class ParseRequest(BaseModel):
    raw: str = Field(max_length=10_000_000)
    name: str = Field(default="Učitani podaci", max_length=200)
    format: Literal["log", "csv"] = "log"
    year: int = Field(default=2000, ge=1900, le=2100)
    offsetMinutes: int = Field(default=0, ge=-840, le=840)


class GeneratorRequest(BaseModel):
    scenario: Literal["chain", "simple", "multiple", "bridge", "popular", "random"] = (
        "chain"
    )
    ips: int = Field(default=80, ge=1, le=3000)
    accounts: int = Field(default=60, ge=2, le=10000)
    events: int = Field(default=1000, ge=1, le=50000)
    groups: int = Field(default=3, ge=0, le=100)
    groupSize: int = Field(default=5, ge=2, le=100)
    overlap: float = Field(default=0.8, ge=0, le=1)
    popularity: float = Field(default=0.1, ge=0, le=1)
    background: float = Field(default=0.3, ge=0, le=1)
    duration: int = Field(default=240, ge=1, le=86400)
    seed: int = Field(default=42, ge=0, le=2**32 - 1)


class ConfigRequest(BaseModel):
    events: list[Event] = Field(max_length=50_000)
    truth: list[list[str]] | None = Field(default=None, max_length=100)
    windowSeconds: int = Field(default=300, ge=1, le=604800)
    windowStart: str | None = None
    threshold: float = Field(default=0.5, gt=0, le=1)
    minCommon: int = Field(default=2, ge=1, le=10000)
    k: int = Field(default=2, ge=0, le=3000)
    minGroup: int = Field(default=3, ge=1, le=3000)
    positional: bool = True

    @field_validator("threshold")
    @classmethod
    def two_decimals(cls, value):
        threshold_percent(value)
        return value

    @field_validator("truth")
    @classmethod
    def finite_truth(cls, value):
        if value is not None and sum(len(g) for g in value) > 3000:
            raise ValueError("Previše ground truth članova.")
        return value


class AnalysisRequest(ConfigRequest):
    method: Literal["naive", "indexed", "prefix"] = "indexed"
    groupMethod: Literal["kcore", "bfs", "dsu"] = "kcore"
    limit: int = Field(default=5, ge=1, le=1_000_000)
    trace: bool = False
    weighted: bool = False


class BenchmarkRequest(ConfigRequest):
    repeats: int = Field(default=3, ge=1, le=5)
    seed: int = Field(default=42, ge=0, le=2**32 - 1)
    scale: bool = False
    popularity: bool = False
    methods: list[Literal["naive", "indexed", "prefix"]] = Field(
        default_factory=lambda: ["naive", "indexed", "prefix"],
        min_length=1,
        max_length=3,
    )
    maxSeconds: int = Field(default=90, ge=5, le=180)


@app.exception_handler(ValueError)
async def value_error(request, exc):
    return JSONResponse({"error": str(exc)}, status_code=400)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "python": platform.python_version(),
        "fastapi": fastapi.__version__,
        "version": "2.0.0",
    }


@app.get("/api/demo")
def demo():
    return generate({"scenario": "chain"})


@app.get("/api/local-log")
def local_log():
    path = ROOT / "data" / "raw" / "OpenSSH_2k.log"
    if not path.is_file():
        raise HTTPException(
            status_code=404, detail="Lokalni OpenSSH primjer nije pronađen."
        )
    return {"name": path.name, "raw": path.read_text(encoding="utf-8")}


@app.post("/api/parse")
def parse(body: ParseRequest):
    result = (
        parse_csv(body.raw)
        if body.format == "csv"
        else parse_log(body.raw, body.year, body.offsetMinutes)
    )
    return {"name": Path(body.name.replace("\\", "/")).name, "truth": None, **result}


@app.post("/api/generate")
def synthetic(body: GeneratorRequest):
    return generate(body.model_dump())


@app.post("/api/analyze")
def analyze_data(body: AnalysisRequest):
    with work_lock:
        return analyze(**body.model_dump(exclude_none=False))


@app.post("/api/benchmark")
def benchmark_data(body: BenchmarkRequest):
    with work_lock:
        return benchmark(**body.model_dump(exclude_none=False))


@app.get("/api/{path:path}", include_in_schema=False)
def unknown_api(path: str):
    raise HTTPException(status_code=404, detail="API ruta nije pronađena.")


if (DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=DIST / "assets"), name="frontend-assets")


@app.get("/", include_in_schema=False)
def index():
    if not (DIST / "index.html").is_file():
        return JSONResponse(
            {
                "error": "Frontend nije izgrađen. Pokreni npm.cmd --prefix frontend run build."
            },
            status_code=503,
        )
    return FileResponse(DIST / "index.html")
