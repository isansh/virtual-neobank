from datetime import datetime, timezone
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


TransactionType = Literal["all", "incoming", "outgoing"]


class TransferCreate(BaseModel):
    sender_card_number: str = Field(pattern=r"^[0-9]{16}$")
    receiver_card_number: str = Field(pattern=r"^[0-9]{16}$")
    amount: Decimal = Field(gt=0, max_digits=15, decimal_places=2, allow_inf_nan=False)
    description: str | None = "Переказ з картки на картку"


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sender_card_id: int | None
    receiver_card_id: int | None
    sender_card_last4: str
    receiver_card_last4: str
    amount: float
    description: str
    status: str
    timestamp: datetime

    @field_validator("timestamp")
    @classmethod
    def restore_utc_timezone(cls, timestamp: datetime) -> datetime:
        # SQLite stores timestamps without timezone information.
        return timestamp.replace(tzinfo=timezone.utc)
