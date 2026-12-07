from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, Integer, String

from app.models.user import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True)
    sender_card_number = Column(String(16), nullable=False, index=True)
    receiver_card_number = Column(String(16), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    description = Column(String, nullable=False, default="Переказ з картки на картку")
    status = Column(String, nullable=False, default="completed")
    timestamp = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
