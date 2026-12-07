from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.routers.deps import get_current_user
from app.schemas.transaction import TransactionOut, TransactionType, TransferCreate
from app.services.transaction_service import TransactionService


router = APIRouter(prefix="/api/transactions", tags=["Transactions"])


@router.post("/transfer", response_model=TransactionOut, status_code=status.HTTP_201_CREATED)
def make_p2p_transfer(
    dto: TransferCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return TransactionService.transfer_p2p(db, current_user.id, dto)


@router.get("/history", response_model=list[TransactionOut])
def get_transactions_history(
    tx_type: TransactionType = "all",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return TransactionService.get_user_history(db, current_user.id, tx_type)
