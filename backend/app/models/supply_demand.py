from datetime import date

from sqlalchemy import BigInteger, Date, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class SupplyDemand(Base):
    __tablename__ = "supply_demand"

    date: Mapped[date] = mapped_column(Date, primary_key=True)
    ticker: Mapped[str] = mapped_column(String(10), primary_key=True)
    foreign_net: Mapped[int | None] = mapped_column(BigInteger)
    inst_net: Mapped[int | None] = mapped_column(BigInteger)
    retail_net: Mapped[int | None] = mapped_column(BigInteger)
    short_volume: Mapped[int | None] = mapped_column(BigInteger)
    short_balance: Mapped[int | None] = mapped_column(BigInteger)
