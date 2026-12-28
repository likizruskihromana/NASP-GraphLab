from __future__ import annotations

import csv
import io
import ipaddress
import re
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import TypedDict, Literal, NotRequired


class AuthEvent(TypedDict):
    timestamp: str
    ip_address: str
    username: str
    login_status: Literal["FAILED", "SUCCESS"]
    event_count: int
    source_line: NotRequired[int]
    process_id: NotRequired[str]
    event_type: NotRequired[str]
    parse_note: NotRequired[str]


UTC = timezone.utc
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
LOG = re.compile(
    r"^(\w{3})\s+(\d{1,2})\s+(\d\d):(\d\d):(\d\d)\s+\S+\s+sshd\[(\d+)\]:\s*(.*)$"
)
REPEAT = re.compile(r"^message repeated (\d+) times?:\s*\[\s*(.*?)\s*\]$", re.I)
FAIL = re.compile(
    r"^Failed password for (?:invalid user )?(\S+) from (\S+)\s+port \d+(?:\s+.*)?$"
)
SUCCESS = re.compile(
    r"^Accepted (?:password|publickey|keyboard-interactive(?:/pam)?) for (\S+) from (\S+)\s+port \d+(?:\s+.*)?$"
)


def iso(date: datetime) -> str:
    return (
        date.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    )


def parse_timestamp(value: str) -> datetime:
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        raise ValueError("CSV datum mora sadržavati vremensku zonu.")
    return dt.astimezone(UTC)


def valid_ip(value: str) -> bool:
    try:
        ipaddress.ip_address(value)
        return "%" not in value
    except ValueError:
        return False


def stats(rows: list[dict], events: list[AuthEvent]) -> dict:
    return dict(
        raw=len(rows),
        accepted=len(events),
        service=sum(r["kind"] == "service" for r in rows),
        unrecognized=sum(r["kind"] == "unrecognized" for r in rows),
        failed=sum(e["event_count"] for e in events if e["login_status"] == "FAILED"),
        success=sum(e["event_count"] for e in events if e["login_status"] == "SUCCESS"),
        ips=len({e["ip_address"] for e in events}),
        accounts=len({e["username"] for e in events}),
    )


def parse_log(raw: str, year: int = 2000, offset_minutes: int = 0) -> dict:
    if not 1900 <= year <= 2100 or not -840 <= offset_minutes <= 840:
        raise ValueError("Nevalidna godina ili UTC pomak.")
    rows, events = [], []
    lines = raw.removeprefix("\ufeff").splitlines()
    if len(lines) > 100_000:
        raise ValueError("Maksimalno 100.000 sirovih linija.")
    for i, line in enumerate(lines, 1):
        match = LOG.fullmatch(line)
        kind, note, event = "unrecognized", "Format nije prepoznat.", None
        if match and match[1] in MONTHS:
            month, day, h, minute, sec, pid, message = match.groups()
            try:
                stamp = datetime(
                    year,
                    MONTHS.index(month) + 1,
                    int(day),
                    int(h),
                    int(minute),
                    int(sec),
                    tzinfo=timezone(timedelta(minutes=offset_minutes)),
                )
            except ValueError:
                stamp = None
            rep = REPEAT.fullmatch(message)
            count, content = (int(rep[1]), rep[2]) if rep else (1, message)
            fail, success = FAIL.fullmatch(content), SUCCESS.fullmatch(content)
            auth = fail or success
            if auth and stamp and valid_ip(auth[2]) and 0 < count <= 1_000_000:
                kind = "failed" if fail else "success"
                note = (
                    "Zbirni zapis: multiplicitet na vremenu zapisa; pojedinačna vremena nisu poznata."
                    if rep
                    else "Eksplicitni ishod autentifikacije."
                )
                event = dict(
                    timestamp=iso(stamp),
                    ip_address=auth[2],
                    username=auth[1],
                    login_status="FAILED" if fail else "SUCCESS",
                    event_count=count,
                    source_line=i,
                    process_id=pid,
                    event_type="repeated" if rep else kind,
                    parse_note=note,
                )
            elif content.startswith(("Failed password", "Accepted ")) or stamp is None:
                note = "Nepotpun ili nevalidan autentifikacijski zapis."
            else:
                kind = "service"
                note = (
                    "Prateća poruka; ne broji se kao dodatna autentifikacija."
                    if re.search(
                        r"PAM|pam_unix|Invalid user|input_userauth_request", message
                    )
                    else "Servisna poruka; nije eksplicitni ishod prijave."
                )
        if event:
            events.append(event)
        rows.append(dict(line=i, raw=line, kind=kind, note=note, event=event))
    if len(events) > 50_000:
        raise ValueError("Maksimalno 50.000 normaliziranih zapisa.")
    return dict(
        rows=rows,
        events=events,
        stats=stats(rows, events),
        assumptions=dict(
            year=year,
            offsetMinutes=offset_minutes,
            source="Godina i zona dodijeljene konfiguracijom; izvorni log ih ne sadrži.",
        ),
    )


def parse_csv(raw: str) -> dict:
    reader = csv.DictReader(io.StringIO(raw.removeprefix("\ufeff")), strict=True)
    required = {"timestamp", "ip_address", "username", "login_status"}
    if not required.issubset(reader.fieldnames or []):
        raise ValueError(
            "CSV mora imati timestamp, ip_address, username, login_status."
        )
    rows, events = [], []
    try:
        for d in reader:
            if len(rows) >= 50_000:
                raise ValueError("CSV prelazi 50.000 zapisa.")
            line = reader.line_num
            event = None
            try:
                stamp = parse_timestamp(d["timestamp"] or "")
                count = int(d.get("event_count") or 1)
                status = (d["login_status"] or "").upper()
                if not (
                    valid_ip(d["ip_address"] or "")
                    and (d["username"] or "").strip()
                    and status in ("FAILED", "SUCCESS")
                    and 0 < count <= 1_000_000
                ):
                    raise ValueError("Nevalidna vrijednost.")
                event = dict(
                    timestamp=iso(stamp),
                    ip_address=d["ip_address"],
                    username=d["username"],
                    login_status=status,
                    event_count=count,
                    source_line=line,
                    event_type="csv",
                )
            except (ValueError, TypeError):
                pass
            if event:
                events.append(event)
            rows.append(
                dict(
                    line=line,
                    raw=", ".join(str(x or "") for x in d.values()),
                    kind=(status.lower() if event else "unrecognized"),
                    note=(
                        "Normalizirani CSV zapis."
                        if event
                        else "Nevalidna vrijednost u obaveznoj koloni."
                    ),
                    event=event,
                )
            )
    except csv.Error as exc:
        raise ValueError(f"Nevalidan CSV: {exc}") from exc
    return dict(rows=rows, events=events, stats=stats(rows, events))


def windows(events: list[AuthEvent], seconds: int = 300) -> list[dict]:
    if not isinstance(seconds, int) or not 1 <= seconds <= 604800:
        raise ValueError("Vremenski prozor mora biti 1–604800 sekundi.")
    buckets = defaultdict(list)
    for event in events:
        stamp = parse_timestamp(event["timestamp"]).timestamp()
        buckets[int(stamp // seconds) * seconds].append(event)
    return [
        dict(
            start=iso(datetime.fromtimestamp(t, UTC)),
            end=iso(datetime.fromtimestamp(t + seconds, UTC)),
            count=len(items),
            failed=sum(
                e["event_count"] for e in items if e["login_status"] == "FAILED"
            ),
            items=items,
        )
        for t, items in sorted(buckets.items())
    ]


def target_sets(events: list[AuthEvent]) -> dict[str, set[str]]:
    sets: dict[str, set[str]] = defaultdict(set)
    for e in events:
        if e["login_status"] == "FAILED":
            sets[e["ip_address"]].add(e["username"])
    return dict(sets)


FIXED = {
    "chain": (
        [
            ["u1", "u2"],
            ["u1", "u2", "u5"],
            ["u1", "u2", "u6"],
            ["u1", "u2", "u3", "u4"],
            ["u3", "u4"],
            ["u7"],
            ["u8"],
        ],
        [[0, 1, 2]],
    ),
    "simple": (
        [["u1", "u2", "u3"], ["u1", "u2", "u3"], ["u1", "u2"], ["u9"]],
        [[0, 1, 2]],
    ),
    "multiple": (
        [
            ["u1", "u2"],
            ["u1", "u2"],
            ["u1", "u2"],
            ["u3", "u4"],
            ["u3", "u4"],
            ["u3", "u4"],
            ["u5"],
        ],
        [[0, 1, 2], [3, 4, 5]],
    ),
    "bridge": (
        [
            ["u1", "u2", "u3"],
            ["u1", "u2", "u3"],
            ["u1", "u2", "u3", "u4"],
            ["u3", "u4", "u5", "u6"],
            ["u4", "u5", "u6"],
            ["u4", "u5", "u6"],
        ],
        [[0, 1, 2], [3, 4, 5]],
    ),
    "popular": ([["popular", c] for c in "abcdefg"], []),
}


def code(i: int) -> str:
    return f"198.18.{i//254}.{i%254+1}"


def lcg(seed: int):
    a = seed & 0xFFFFFFFF

    def rand() -> float:
        nonlocal a
        a = (a * 1664525 + 1013904223) & 0xFFFFFFFF
        return a / (1 << 32)

    return rand


def generate(config: dict | None = None) -> dict:
    config = config or {}
    scenario = config.get("scenario", "chain")
    events = []
    truth = []
    base = datetime(2026, 12, 16, 10, tzinfo=UTC)

    def put(i, user, sec, count=1, status="FAILED"):
        events.append(
            dict(
                timestamp=iso(base + timedelta(seconds=sec)),
                ip_address=code(i),
                username=user,
                login_status=status,
                event_count=count,
                source_line=len(events) + 1,
                event_type="synthetic",
            )
        )

    if scenario in FIXED:
        targets, labels = FIXED[scenario]
        for i, us in enumerate(targets):
            for u in us:
                put(i, u, len(events) % 240, 5 if scenario == "chain" and i == 6 else 1)
        truth = [[code(i) for i in group] for group in labels]
        put(len(targets) - 1, "u8", 150, 1, "SUCCESS")
    elif scenario == "random":
        n, u = int(config.get("ips", 80)), int(config.get("accounts", 60))
        size, groups = int(config.get("groupSize", 5)), int(config.get("groups", 3))
        count, duration = max(n, int(config.get("events", 1000))), int(
            config.get("duration", 240)
        )
        overlap, pop, background = (
            float(config.get(k, v))
            for k, v in [("overlap", 0.8), ("popularity", 0.1), ("background", 0.3)]
        )
        if not (
            1 <= n <= 3000
            and 2 <= u <= 10000
            and 2 <= size <= 100
            and 0 <= groups <= 100
            and count <= 50000
            and 1 <= duration <= 86400
            and all(0 <= x <= 1 for x in (overlap, pop, background))
        ):
            raise ValueError("Parametri generatora izvan dozvoljenog raspona.")
        groups = min(n // size, groups)
        rng = lcg(int(config.get("seed", 42)))
        truth = [[code(g * size + j) for j in range(size)] for g in range(groups)]
        for t in range(count):
            i = t if t < n else int(rng() * n)
            g = i // size
            shared = g < groups and rng() < overlap and rng() >= background
            account = "u" + str(
                (g * 5 + int(rng() * 5)) % u
                if shared
                else (0 if rng() < pop else int(rng() * u))
            )
            put(
                i,
                account,
                int(rng() * duration),
                1,
                "SUCCESS" if rng() < 0.04 else "FAILED",
            )
    else:
        raise ValueError("Nepoznat sintetički scenario.")
    rows = [
        dict(
            line=i,
            raw=",".join(
                str(e[x])
                for x in (
                    "timestamp",
                    "ip_address",
                    "username",
                    "login_status",
                    "event_count",
                )
            ),
            kind=e["login_status"].lower(),
            note="Sintetički događaj; ground truth je odvojen.",
            event=e,
        )
        for i, e in enumerate(events, 1)
    ]
    return dict(
        name="Sintetički – " + scenario,
        rows=rows,
        events=events,
        truth=truth,
        stats=stats(rows, events),
        scenario=scenario,
    )
