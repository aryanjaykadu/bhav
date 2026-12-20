"""Anonymous, seven-day produce listings. Only structured fields cross the network."""
from contextlib import closing
import hashlib
import os
from pathlib import Path
import secrets
import sqlite3
import time
from typing import Literal

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field

from .crops import CROPS
from .geo import DISTRICTS

router = APIRouter(prefix="/api/circle")
TTL = 7 * 86400


class Action(BaseModel):
    model_config = {"extra": "forbid"}
    key: str = Field(pattern=r"^[a-f0-9]{64}$")
    op: Literal["list", "post", "close", "reply", "withdraw", "select"]
    id: int = Field(default=0, ge=0, le=2**53-1)
    reply: int = Field(default=0, ge=0, le=2**53-1)
    side: Literal["buy", "sell"] = "sell"
    district: str = Field(default="", max_length=64)
    crop: str = Field(default="", max_length=64)
    qty: int = Field(default=1, ge=1, le=10000, strict=True)
    price: int | None = Field(default=None, ge=1, le=99999, strict=True)


@router.post("/key")
def issue(response: Response):
    response.headers["Cache-Control"] = "no-store"
    return {"key": secrets.token_hex(32)}


@router.post("")
def board(body: Action, response: Response):
    response.headers["Cache-Control"] = "no-store"
    owner = hashlib.sha256(body.key.encode()).hexdigest()
    root = Path(os.environ.get("BHAV_STATE_DIR") or Path.home() / ".bhav")
    root.mkdir(parents=True, exist_ok=True)
    now = int(time.time())
    with closing(sqlite3.connect(root / "circle.sqlite")) as db, db:
        db.row_factory = sqlite3.Row
        db.executescript("""
        PRAGMA foreign_keys=ON;
        CREATE TABLE IF NOT EXISTS listing(
          id INTEGER PRIMARY KEY AUTOINCREMENT, owner TEXT, side TEXT, crop TEXT,
          district TEXT, qty INTEGER, price INTEGER, expires INTEGER, selected INTEGER);
        CREATE TABLE IF NOT EXISTS bid(
          id INTEGER PRIMARY KEY AUTOINCREMENT, listing INTEGER REFERENCES listing(id)
          ON DELETE CASCADE, bidder TEXT, price INTEGER, UNIQUE(listing,bidder));
        """)
        db.execute("DELETE FROM listing WHERE expires<=?", (now,))
        if body.op == "post":
            if body.crop not in CROPS or body.district not in DISTRICTS or not body.price:
                raise HTTPException(422, "Invalid listing")
            if db.execute("SELECT count(*) FROM listing WHERE owner=?", (owner,)).fetchone()[0] >= 10:
                raise HTTPException(409, "Close an existing listing first")
            db.execute("""INSERT INTO listing(owner,side,crop,district,qty,price,expires)
                          VALUES(?,?,?,?,?,?,?)""",
                       (owner, body.side, body.crop, body.district, body.qty, body.price, now + TTL))
        elif body.op != "list":
            row = db.execute("SELECT * FROM listing WHERE id=?", (body.id,)).fetchone()
            if not row:
                raise HTTPException(404, "Listing expired or closed")
            if (body.op in ("close", "select")) != (row["owner"] == owner):
                raise HTTPException(403, "Invalid listing action")
            if body.op == "close":
                db.execute("DELETE FROM listing WHERE id=?", (body.id,))
            elif body.op == "withdraw":
                db.execute("UPDATE listing SET selected=NULL WHERE id=? AND selected IN "
                           "(SELECT id FROM bid WHERE bidder=?)", (body.id, owner))
                db.execute("DELETE FROM bid WHERE listing=? AND bidder=?", (body.id, owner))
            elif body.op == "select":
                if not db.execute("SELECT id FROM bid WHERE listing=? AND id=?", (body.id, body.reply)).fetchone():
                    raise HTTPException(404, "Reply unavailable")
                db.execute("UPDATE listing SET selected=? WHERE id=?", (body.reply, body.id))
            else:
                if not body.price:
                    raise HTTPException(422, "Missing price")
                if row["selected"] or db.execute("SELECT count(*) FROM bid WHERE listing=?", (body.id,)).fetchone()[0] >= 40:
                    raise HTTPException(409, "Listing unavailable")
                db.execute("INSERT INTO bid(listing,bidder,price) VALUES(?,?,?) "
                           "ON CONFLICT(listing,bidder) DO UPDATE SET price=excluded.price",
                           (body.id, owner, body.price))
        items = []
        for row in db.execute("""SELECT l.*,b.id AS bid_id,b.price AS offered FROM listing l
                LEFT JOIN bid b ON b.listing=l.id AND b.bidder=?
                ORDER BY (l.owner=? OR b.id IS NOT NULL) DESC,l.id DESC LIMIT 150""", (owner, owner)):
            mine = row["owner"] == owner
            bids = db.execute("SELECT id,price FROM bid WHERE listing=? ORDER BY id", (row["id"],)) if mine else []
            items.append(dict(id=row["id"], side=row["side"], crop=row["crop"], district=row["district"],
                              qty=row["qty"], price=row["price"], expires=row["expires"], mine=mine,
                              offered=row["offered"], reserved=bool(row["selected"]),
                              matched=bool(row["selected"] and row["selected"] == row["bid_id"]),
                              replies=[dict(id=b["id"], price=b["price"], chosen=b["id"] == row["selected"]) for b in bids]))
    return {"items": items}
