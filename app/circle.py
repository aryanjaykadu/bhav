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
DEAL_TTL = 90 * 86400
CONTACT_TTL = 7 * 86400


class Action(BaseModel):
    model_config = {"extra": "forbid"}
    key: str = Field(pattern=r"^[a-f0-9]{64}$")
    op: Literal["list", "post", "close", "reply", "withdraw", "select", "confirm", "cancel_deal", "contact"]
    id: int = Field(default=0, ge=0, le=2**53-1)
    reply: int = Field(default=0, ge=0, le=2**53-1)
    side: Literal["buy", "sell"] = "sell"
    district: str = Field(default="", max_length=64)
    crop: str = Field(default="", max_length=64)
    qty: int = Field(default=1, ge=1, le=10000, strict=True)
    contact: str | None = Field(default=None, pattern=r"^[+]?[0-9]{10,15}$")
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
    with closing(sqlite3.connect(root / "circle.sqlite", timeout=15)) as db, db:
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
        db.execute("""CREATE TABLE IF NOT EXISTS deal(
          id INTEGER PRIMARY KEY AUTOINCREMENT, listing INTEGER UNIQUE,
          seller TEXT NOT NULL, buyer TEXT NOT NULL, crop TEXT NOT NULL,
          district TEXT NOT NULL, qty INTEGER NOT NULL, price INTEGER NOT NULL,
          created INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'agreed')""")
        db.execute("""CREATE TABLE IF NOT EXISTS deal_contact(
          deal INTEGER NOT NULL REFERENCES deal(id), owner TEXT NOT NULL, phone TEXT NOT NULL,
          PRIMARY KEY(deal,owner))""")
        db.execute("CREATE INDEX IF NOT EXISTS deal_seller ON deal(seller, created)")
        db.execute("CREATE INDEX IF NOT EXISTS deal_buyer ON deal(buyer, created)")
        # Acquire the write lock before reading state to serialize competing decisions.
        db.execute("BEGIN IMMEDIATE")
        db.execute("DELETE FROM deal_contact WHERE deal IN (SELECT id FROM deal WHERE created<=?)", (now-CONTACT_TTL,))
        db.execute("DELETE FROM deal WHERE created<=?", (now-DEAL_TTL,))
        db.execute("DELETE FROM listing WHERE expires<=? AND id NOT IN (SELECT listing FROM deal)", (now,))
        if body.op == "post":
            if body.crop not in CROPS or body.district not in DISTRICTS or not body.price:
                raise HTTPException(422, "Invalid listing")
            if db.execute("SELECT count(*) FROM listing WHERE owner=? AND id NOT IN (SELECT listing FROM deal)", (owner,)).fetchone()[0] >= 10:
                raise HTTPException(409, "Close an existing listing first")
            db.execute("""INSERT INTO listing(owner,side,crop,district,qty,price,expires)
                          VALUES(?,?,?,?,?,?,?)""",
                       (owner, body.side, body.crop, body.district, body.qty, body.price, now + TTL))
        elif body.op != "list":
            row = db.execute("SELECT * FROM listing WHERE id=?", (body.id,)).fetchone()
            if not row:
                raise HTTPException(404, "Listing expired or closed")
            deal = db.execute("SELECT * FROM deal WHERE listing=?", (body.id,)).fetchone()
            if body.op == "contact":
                if not deal or deal["state"]!="agreed" or owner not in (deal["seller"],deal["buyer"]) or deal["created"]<=now-CONTACT_TTL:
                    raise HTTPException(403, "Deal unavailable")
                if body.contact:
                    db.execute("INSERT INTO deal_contact(deal,owner,phone) VALUES(?,?,?) "
                               "ON CONFLICT(deal,owner) DO UPDATE SET phone=excluded.phone",
                               (deal["id"],owner,body.contact))
                else:
                    db.execute("DELETE FROM deal_contact WHERE deal=? AND owner=?",(deal["id"],owner))
            elif body.op == "cancel_deal":
                if not deal or owner not in (deal["seller"], deal["buyer"]):
                    raise HTTPException(403, "Deal unavailable")
                db.execute("UPDATE deal SET state='cancelled' WHERE id=? AND state='agreed'", (deal["id"],))
                db.execute("DELETE FROM deal_contact WHERE deal=?", (deal["id"],))
            elif deal:
                if body.op != "confirm" or owner not in (deal["seller"], deal["buyer"]):
                    raise HTTPException(409, "Deal already recorded")
            elif body.op == "confirm":
                bid = db.execute("SELECT * FROM bid WHERE listing=? AND id=? AND bidder=?",
                                 (body.id, row["selected"], owner)).fetchone()
                if not bid or row["expires"] <= now:
                    raise HTTPException(409, "Selection unavailable")
                seller, buyer = (row["owner"], owner) if row["side"]=="sell" else (owner, row["owner"])
                db.execute("""INSERT INTO deal(listing,seller,buyer,crop,district,qty,price,created)
                              VALUES(?,?,?,?,?,?,?,?)""",
                           (body.id,seller,buyer,row["crop"],row["district"],row["qty"],bid["price"],now))
            elif (body.op in ("close", "select")) != (row["owner"] == owner):
                raise HTTPException(403, "Invalid listing action")
            elif body.op == "close":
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
                WHERE NOT EXISTS (SELECT 1 FROM deal d WHERE d.listing=l.id)
                ORDER BY (l.owner=? OR b.id IS NOT NULL) DESC,l.id DESC LIMIT 150""", (owner, owner)):
            mine = row["owner"] == owner
            bids = db.execute("SELECT id,price FROM bid WHERE listing=? ORDER BY id", (row["id"],)) if mine else []
            items.append(dict(id=row["id"], side=row["side"], crop=row["crop"], district=row["district"],
                              qty=row["qty"], price=row["price"], expires=row["expires"], mine=mine,
                              offered=row["offered"], reserved=bool(row["selected"]),
                              matched=bool(row["selected"] and row["selected"] == row["bid_id"]),
                              replies=[dict(id=b["id"], price=b["price"], chosen=b["id"] == row["selected"]) for b in bids]))
        # Return completed agreement records only to the two participants.
        for deal in db.execute("""SELECT d.*,l.side,l.owner FROM deal d JOIN listing l ON l.id=d.listing
                                  WHERE d.seller=? OR d.buyer=? ORDER BY d.created DESC LIMIT 150""", (owner,owner)):
            contacts = {r["owner"]:r["phone"] for r in db.execute(
                "SELECT owner,phone FROM deal_contact WHERE deal=?", (deal["id"],))}
            other = deal["buyer"] if owner == deal["seller"] else deal["seller"]
            items.append(dict(contact=contacts.get(other),own_contact=contacts.get(owner),contact_open=deal["state"]=="agreed" and deal["created"]>now-CONTACT_TTL,id=deal["listing"],side=deal["side"],crop=deal["crop"],district=deal["district"],
                              qty=deal["qty"],price=deal["price"],mine=deal["owner"]==owner,offered=None,
                              reserved=True,matched=True,replies=[],deal=deal["state"],deal_id=deal["id"]))
    return {"items": items}
