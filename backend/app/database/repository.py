"""Trips and Bookings repository with DynamoDB backing and in-memory fallback."""

from __future__ import annotations

import os
import threading
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

import boto3


def _to_dynamo(value: Any) -> Any:
    if isinstance(value, float):
        return Decimal(str(value))
    if isinstance(value, dict):
        return {k: _to_dynamo(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_to_dynamo(v) for v in value]
    return value


def _from_dynamo(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value % 1 == 0 else float(value)
    if isinstance(value, dict):
        return {k: _from_dynamo(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_from_dynamo(v) for v in value]
    return value


class TripRepository:
    """Stores Trip records in DynamoDB when TRIPS_TABLE_NAME is set, else in memory."""

    _memory: dict[str, dict[str, Any]] = {}
    _lock = threading.Lock()

    def __init__(self, table_name: str | None = None, region: str | None = None) -> None:
        self.table_name = table_name if table_name is not None else os.getenv("TRIPS_TABLE_NAME", "")
        self.region = region or os.getenv("AWS_REGION", "ap-south-2")
        self._table = None
        if self.table_name:
            self._table = boto3.resource("dynamodb", region_name=self.region).Table(self.table_name)

    def create(self, payload: dict[str, Any]) -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        trip_id = payload.get("trip_id") or f"trip_{uuid.uuid4().hex[:10]}"
        record = {
            **payload,
            "trip_id": trip_id,
            "status": payload.get("status") or "planned",
            "created_at": now,
            "updated_at": now,
        }
        if self._table is not None:
            self._table.put_item(Item=_to_dynamo(record))
        else:
            with self._lock:
                self._memory[trip_id] = record
        return record

    def get(self, trip_id: str) -> dict[str, Any] | None:
        if self._table is not None:
            resp = self._table.get_item(Key={"trip_id": trip_id})
            item = resp.get("Item")
            return _from_dynamo(item) if item else None
        with self._lock:
            return self._memory.get(trip_id)

    def list_all(self, user_id: str | None = None) -> list[dict[str, Any]]:
        if self._table is not None:
            raw_items: list[dict[str, Any]] = []
            resp = self._table.scan()
            raw_items.extend(resp.get("Items") or [])
            while "LastEvaluatedKey" in resp:
                resp = self._table.scan(ExclusiveStartKey=resp["LastEvaluatedKey"])
                raw_items.extend(resp.get("Items") or [])
            items = [_from_dynamo(i) for i in raw_items]
        else:
            with self._lock:
                items = list(self._memory.values())
        if user_id:
            items = [i for i in items if i.get("user_id") == user_id]
        return sorted(items, key=lambda i: i.get("created_at", ""), reverse=True)

    def delete(self, trip_id: str) -> bool:
        if self._table is not None:
            resp = self._table.delete_item(Key={"trip_id": trip_id}, ReturnValues="ALL_OLD")
            return bool(resp.get("Attributes"))
        with self._lock:
            return self._memory.pop(trip_id, None) is not None


class BookingRepository:
    """Stores Booking records in DynamoDB when BOOKINGS_TABLE_NAME is set, else in memory."""

    _memory: dict[str, dict[str, Any]] = {}
    _lock = threading.Lock()

    def __init__(self, table_name: str | None = None, region: str | None = None) -> None:
        self.table_name = table_name if table_name is not None else os.getenv("BOOKINGS_TABLE_NAME", "")
        self.region = region or os.getenv("AWS_REGION", "ap-south-2")
        self._table = None
        if self.table_name:
            self._table = boto3.resource("dynamodb", region_name=self.region).Table(self.table_name)

    def create(self, payload: dict[str, Any]) -> dict[str, Any]:
        now = datetime.now(timezone.utc).isoformat()
        booking_id = payload.get("booking_id") or f"bk_{uuid.uuid4().hex[:10]}"
        record = {
            **payload,
            "booking_id": booking_id,
            "status": payload.get("status") or "pending_confirmation",
            "created_at": now,
        }
        if self._table is not None:
            self._table.put_item(Item=_to_dynamo(record))
        else:
            with self._lock:
                self._memory[booking_id] = record
        return record

    def get(self, booking_id: str) -> dict[str, Any] | None:
        if self._table is not None:
            resp = self._table.get_item(Key={"booking_id": booking_id})
            item = resp.get("Item")
            return _from_dynamo(item) if item else None
        with self._lock:
            return self._memory.get(booking_id)

    def list_all(self, trip_id: str | None = None) -> list[dict[str, Any]]:
        if self._table is not None:
            raw_items: list[dict[str, Any]] = []
            resp = self._table.scan()
            raw_items.extend(resp.get("Items") or [])
            while "LastEvaluatedKey" in resp:
                resp = self._table.scan(ExclusiveStartKey=resp["LastEvaluatedKey"])
                raw_items.extend(resp.get("Items") or [])
            items = [_from_dynamo(i) for i in raw_items]
        else:
            with self._lock:
                items = list(self._memory.values())
        if trip_id:
            items = [i for i in items if i.get("trip_id") == trip_id]
        return sorted(items, key=lambda i: i.get("created_at", ""), reverse=True)
