from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import func, or_, select, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.models.card import Card
from app.models.transaction import Transaction
from app.schemas.transaction import TransactionOut, TransactionType, TransferCreate


class TransactionService:
    @staticmethod
    def transfer_p2p(db: Session, user_id: int, dto: TransferCreate) -> TransactionOut:
        if dto.sender_card_number == dto.receiver_card_number:
            raise HTTPException(status_code=400, detail="Неможливо переказати кошти на ту саму картку")

        db.rollback()
        try:
            db.execute(text("BEGIN IMMEDIATE"))
            sender = db.scalar(select(Card).where(
                Card.card_number == dto.sender_card_number, Card.user_id == user_id
            ))
            if sender is None:
                raise HTTPException(status_code=404, detail="Картку відправника не знайдено")
            if sender.status != "active":
                raise HTTPException(status_code=400, detail="Картку відправника заблоковано")

            receiver = db.scalar(select(Card).where(Card.card_number == dto.receiver_card_number))
            if receiver is None:
                raise HTTPException(status_code=404, detail="Картку отримувача не знайдено")
            if receiver.status != "active":
                raise HTTPException(status_code=400, detail="Картку отримувача заблоковано")
            if receiver.currency != sender.currency:
                raise HTTPException(status_code=400, detail="Валюти карток мають збігатися")

            sender_balance = Decimal(str(sender.balance))
            if sender_balance < dto.amount:
                raise HTTPException(status_code=400, detail="Недостатньо коштів на рахунку")

            now = datetime.now(timezone.utc)
            day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
            spent_today = db.scalar(select(
                func.round(func.coalesce(func.sum(Transaction.amount), 0), 2)
            ).where(
                Transaction.sender_card_id == sender.id,
                Transaction.timestamp >= day_start,
                Transaction.status == "completed",
            ))
            if Decimal(str(spent_today)) + dto.amount > Decimal(str(sender.daily_limit)):
                raise HTTPException(status_code=400, detail="Перевищено добовий ліміт картки")

            month_start = day_start.replace(day=1)
            spent_this_month = db.scalar(select(
                func.round(func.coalesce(func.sum(Transaction.amount), 0), 2)
            ).where(
                Transaction.sender_card_id == sender.id,
                Transaction.timestamp >= month_start,
                Transaction.timestamp <= now,
                Transaction.status == "completed",
            ))
            if Decimal(str(spent_this_month)) + dto.amount > Decimal(str(sender.monthly_limit)):
                raise HTTPException(status_code=400, detail="Перевищено місячний ліміт картки")

            sender.balance = float(sender_balance - dto.amount)
            receiver.balance = float(Decimal(str(receiver.balance)) + dto.amount)
            transaction = Transaction(
                sender_card_id=sender.id,
                receiver_card_id=receiver.id,
                sender_card_last4=sender.card_number[-4:],
                receiver_card_last4=receiver.card_number[-4:],
                amount=float(dto.amount),
                description=(dto.description or "").strip() or "Переказ з картки на картку",
                status="completed",
                timestamp=now,
            )
            db.add(transaction)
            db.flush()
            result = TransactionOut.model_validate(transaction)
            db.commit()
            return result
        except SQLAlchemyError as exc:
            db.rollback()
            raise HTTPException(status_code=500, detail="Помилка проведення транзакції") from exc
        except Exception:
            db.rollback()
            raise

    @staticmethod
    def get_user_history(db: Session, user_id: int, tx_type: TransactionType = "all"):
        card_ids = select(Card.id).where(Card.user_id == user_id)
        outgoing = Transaction.sender_card_id.in_(card_ids)
        incoming = Transaction.receiver_card_id.in_(card_ids)
        filters = {"all": or_(outgoing, incoming), "incoming": incoming, "outgoing": outgoing}
        return db.scalars(
            select(Transaction)
            .where(filters[tx_type])
            .order_by(Transaction.timestamp.desc(), Transaction.id.desc())
        ).all()
