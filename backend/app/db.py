import datetime
from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy import String, Numeric, DateTime, ForeignKey, Text, Boolean, text
from app.config import settings

# Database engine and sessionmaker
engine = create_async_engine(settings.DATABASE_URL, echo=False)
async_session = async_sessionmaker(engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass

class Bank(Base):
    __tablename__ = "banks"
    
    code: Mapped[str] = mapped_column(String(20), primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    website: Mapped[str] = mapped_column(String(255), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

class CurrencyRate(Base):
    __tablename__ = "currency_rates"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    bank_code: Mapped[str] = mapped_column(String(20), ForeignKey("banks.code"), nullable=False)
    currency: Mapped[str] = mapped_column(String(10), nullable=False) # USD, EUR, GBP, XAU (Gold)
    bid: Mapped[float] = mapped_column(Numeric(12, 4), nullable=False)
    ask: Mapped[float] = mapped_column(Numeric(12, 4), nullable=False)
    premium: Mapped[float] = mapped_column(Numeric(12, 4), default=0.0) # Used for Gold purchasing premiums
    timestamp: Mapped[datetime.datetime] = mapped_column(DateTime, default=datetime.datetime.utcnow, index=True)

class FrictionConfig(Base):
    __tablename__ = "friction_config"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    source_bank: Mapped[str] = mapped_column(String(20), ForeignKey("banks.code"), nullable=False)
    target_bank: Mapped[str] = mapped_column(String(20), ForeignKey("banks.code"), nullable=False)
    wire_fee: Mapped[float] = mapped_column(Numeric(12, 4), default=0.0)      # inter-bank wire fee in ETB
    transfer_tax_pct: Mapped[float] = mapped_column(Numeric(6, 4), default=0.0) # tax percentage (e.g., 0.005 for 0.5%)
    clearing_hours: Mapped[float] = mapped_column(Numeric(4, 2), default=2.0)  # clearing duration in hours
    compliance_limit: Mapped[float] = mapped_column(Numeric(18, 4), default=1000000.0) # daily compliance cap

class MarketTelemetry(Base):
    __tablename__ = "market_telemetry"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    key: Mapped[str] = mapped_column(String(50), unique=True, index=True) # NBE_INDICATIVE, PARALLEL_USD, PARALLEL_EUR, GOLD_SPOT
    value: Mapped[float] = mapped_column(Numeric(18, 4), nullable=False)
    timestamp: Mapped[datetime.datetime] = mapped_column(DateTime, default=datetime.datetime.utcnow)

# Database helper function
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()

# Seed default institutional metadata
async def seed_data(session: AsyncSession):
    banks_data = [
        {"code": "CBE", "name": "Commercial Bank of Ethiopia", "website": "https://www.cbe.com.et"},
        {"code": "AWASH", "name": "Awash Bank", "website": "https://awashbank.com"},
        {"code": "DASHEN", "name": "Dashen Bank", "website": "https://dashenbanksc.com"},
        {"code": "BOA", "name": "Bank of Abyssinia", "website": "https://www.bankofabyssinia.com"},
        {"code": "HIBRET", "name": "Hibret Bank", "website": "https://www.hibretbank.com.et"},
        {"code": "COOP", "name": "Cooperative Bank of Oromia", "website": "https://coopbankoromia.com.et"},
        {"code": "NIB", "name": "Nib International Bank", "website": "https://www.nibbanksc.com"},
        {"code": "ZEMEN", "name": "Zemen Bank", "website": "https://www.zemenbank.com"},
        {"code": "WEGAGEN", "name": "Wegagen Bank", "website": "https://www.wegagen.com"},
        {"code": "IFB_ALFAROQ", "name": "Al-Faroq Independent Forex Bureau", "website": None},
        {"code": "IFB_ADDIS", "name": "Addis Independent Forex Bureau", "website": None},
    ]
    
    # Insert banks if they don't exist
    for b in banks_data:
        result = await session.execute(text(f"SELECT 1 FROM banks WHERE code = '{b['code']}'"))
        if not result.scalar():
            await session.execute(
                text("INSERT INTO banks (code, name, website, is_active) VALUES (:code, :name, :website, :is_active)"),
                {"code": b["code"], "name": b["name"], "website": b["website"], "is_active": True}
            )
            
    # Seed default friction config pairs for demo matrices if they don't exist
    result = await session.execute(text("SELECT COUNT(*) FROM friction_config"))
    if result.scalar() == 0:
        # Generate cross inter-bank frictions dynamically
        for source in banks_data:
            for target in banks_data:
                if source["code"] == target["code"]:
                    continue
                # Base friction values
                wire_fee = 50.0 if "IFB" not in source["code"] else 0.0
                tax_pct = 0.005 # 0.5% interbank transfer tax
                clearing = 1.0 if "IFB" in source["code"] or "IFB" in target["code"] else 2.0
                limit = 2000000.0 if "CBE" in source["code"] else 500000.0
                
                await session.execute(
                    text("""
                        INSERT INTO friction_config (source_bank, target_bank, wire_fee, transfer_tax_pct, clearing_hours, compliance_limit)
                        VALUES (:source, :target, :wire_fee, :tax_pct, :clearing, :limit)
                    """),
                    {
                        "source": source["code"],
                        "target": target["code"],
                        "wire_fee": wire_fee,
                        "tax_pct": tax_pct,
                        "clearing": clearing,
                        "limit": limit
                    }
                )
    
    # Seed default telemetry indicators
    telemetries = [
        {"key": "NBE_INDICATIVE", "value": 118.50},
        {"key": "PARALLEL_USD", "value": 132.80},
        {"key": "PARALLEL_EUR", "value": 141.20},
        {"key": "GOLD_SPOT", "value": 2315.40}, # USD per troy ounce
    ]
    for tel in telemetries:
        result = await session.execute(text(f"SELECT 1 FROM market_telemetry WHERE key = '{tel['key']}'"))
        if not result.scalar():
            await session.execute(
                text("INSERT INTO market_telemetry (key, value, timestamp) VALUES (:key, :value, NOW())"),
                {"key": tel["key"], "value": tel["value"]}
            )

    await session.commit()

# Init Database tables
async def init_db():
    async with engine.begin() as conn:
        # Create all tables if they don't exist
        await conn.run_sync(Base.metadata.create_all)
        
        # Check if TimescaleDB extension is loaded and turn currency_rates into a hypertable
        try:
            # Check for TimescaleDB extension
            result = await conn.execute(text("SELECT extname FROM pg_extension WHERE extname = 'timescaledb'"))
            ext = result.scalar()
            if ext == 'timescaledb':
                # Convert rates to hypertable if not already a hypertable
                # Note: TimescaleDB requires primary keys to include the time column.
                # In this mock/demo, we can skip if constraints conflict, or run table adjustments.
                await conn.execute(text("SELECT create_hypertable('currency_rates', 'timestamp', if_not_exists => TRUE);"))
        except Exception:
            # TimescaleDB is not loaded or we are running in basic PostgreSQL. Fail gracefully.
            pass
            
    # Seed data
    async with async_session() as session:
        await seed_data(session)
