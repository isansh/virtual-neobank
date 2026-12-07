from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String

from app.models.user import Base


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True)
    # A legacy transfer can reference a card that no longer exists.
    sender_card_id = Column(Integer, ForeignKey("cards.id"), index=True)
    receiver_card_id = Column(Integer, ForeignKey("cards.id"), index=True)
    sender_card_last4 = Column(String(4), nullable=False)
    receiver_card_last4 = Column(String(4), nullable=False)
    amount = Column(Float, nullable=False)
    description = Column(String, nullable=False, default="Переказ з картки на картку")
    status = Column(String, nullable=False, default="completed")
    timestamp = Column(DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))
