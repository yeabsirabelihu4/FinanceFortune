import asyncio
import datetime
from typing import List, Dict, Any
from fastapi import FastAPI, Depends, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, text

# Local module imports
from app.config import settings
from app.db import get_db, init_db, Bank, CurrencyRate, MarketTelemetry
from app.quantitative.friction_matrix import calculate_friction_matrix
from app.scrapers.scheduler import ScraperScheduler
from app.ml.models import forecaster

app = FastAPI(
    title="FinanceFortune Intelligence & Arbitrage API",
    version="1.0.0",
    description="Enterprise API Gateway orchestrating spatial scrapers, interbank friction matrix calculations, and macroeconomic ML simulations."
)

# Configure CORS for React UI access
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def send_personal_message(self, message: dict, websocket: WebSocket):
        await websocket.send_json(message)

    async def broadcast(self, message: dict):
        # Gather all broadcast coroutines
        if not self.active_connections:
            return
        tasks = [connection.send_json(message) for connection in self.active_connections]
        await asyncio.gather(*tasks, return_exceptions=True)

manager = ConnectionManager()
scheduler = None

# WebSocket broadcaster callback
async def broadcast_rates_callback(rates: List[Dict[str, Any]]):
    payload = {
        "event": "rates_update",
        "timestamp": datetime.datetime.utcnow().isoformat(),
        "rates": rates
    }
    await manager.broadcast(payload)

@app.on_event("startup")
async def startup_event():
    global scheduler
    print("Starting FinanceFortune Backend...")
    # 1. Initialize DB and run seeding
    await init_db()
    
    # 2. Start Periodic Scraper Scheduler
    scheduler = ScraperScheduler(ws_broadcast_callback=broadcast_rates_callback)
    await scheduler.start()
    
    # 3. Trigger an initial scraping run in the background so data is filled immediately
    asyncio.create_task(scheduler.run_scraping_cycle())

@app.on_event("shutdown")
async def shutdown_event():
    global scheduler
    if scheduler:
        await scheduler.stop()
    print("Stopping FinanceFortune Backend...")

# WebSocket router
@app.websocket("/ws/rates")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        # Send initial message on connection
        await websocket.send_json({
            "event": "connection_established",
            "message": "Connected to FinanceFortune Live Telemetry Gateway.",
            "timestamp": datetime.datetime.utcnow().isoformat()
        })
        # Keep connection open and listen for any client heartbeats
        while True:
            data = await websocket.receive_text()
            # Respond to client ping to prevent timeouts
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(websocket)

# API Endpoints
@app.get("/api/health")
def health_check():
    return {"status": "healthy", "timestamp": datetime.datetime.utcnow()}

@app.get("/api/banks")
async def get_banks(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Bank).where(Bank.is_active == True))
    banks = result.scalars().all()
    return [{"code": b.code, "name": b.name, "website": b.website} for b in banks]

@app.get("/api/rates/latest")
async def get_latest_rates(db: AsyncSession = Depends(get_db)):
    # Fetch the single latest rates per bank and currency
    sql = text("""
        SELECT DISTINCT ON (bank_code, currency) bank_code, currency, bid, ask, premium, timestamp 
        FROM currency_rates 
        ORDER BY bank_code, currency, timestamp DESC;
    """)
    result = await db.execute(sql)
    rows = result.all()
    return [
        {
            "bank_code": row[0],
            "currency": row[1],
            "bid": float(row[2]),
            "ask": float(row[3]),
            "premium": float(row[4]),
            "timestamp": row[5].isoformat()
        } for row in rows
    ]

@app.get("/api/arbitrage")
async def get_arbitrage_matrix(
    currency: str = "USD",
    trade_volume: float = Query(default=10000.0, description="Arbitrage trade volume in base currency (USD)"),
    db: AsyncSession = Depends(get_db)
):
    matrix_data = await calculate_friction_matrix(db, currency=currency, trade_volume_usd=trade_volume)
    return matrix_data

@app.get("/api/telemetry")
async def get_telemetry(db: AsyncSession = Depends(get_db)):
    # Fetch latest telemetry indices
    result = await db.execute(select(MarketTelemetry))
    items = result.scalars().all()
    
    # Calculate some mock volatility metrics for display
    import random
    data = []
    for item in items:
        # Mock daily change
        change = random.uniform(-0.8, 1.2)
        if item.key == "GOLD_SPOT":
            change = random.uniform(-15.0, 25.0)
            
        data.append({
            "key": item.key,
            "value": float(item.value),
            "change": round(change, 2),
            "change_pct": round((change / float(item.value)) * 100, 2),
            "timestamp": item.timestamp.isoformat()
        })
    return data

@app.get("/api/forecast")
async def get_macro_forecast(
    m2_expansion: float = Query(default=25.0, description="Annual Broad Money M2 Growth rate (%)"),
    gold_spot: float = Query(default=2315.0, description="Gold Spot price in USD"),
    reserve_requirement: float = Query(default=10.0, description="NBE Reserve Requirement ratio (%)"),
    days: int = Query(default=30, ge=7, le=60, description="Forecast step size in days"),
    db: AsyncSession = Depends(get_db)
):
    # Fetch latest USD rates for Commercial Bank of Ethiopia to seed the sequence
    query = (
        select(CurrencyRate.ask)
        .where(CurrencyRate.bank_code == "CBE", CurrencyRate.currency == "USD")
        .order_by(CurrencyRate.timestamp.desc())
        .limit(20)
    )
    result = await db.execute(query)
    historical_asks = [float(row[0]) for row in result.all()]
    
    # Reverse to make chronological
    historical_asks.reverse()
    
    # If no data found, generate default baseline
    if not historical_asks:
        historical_asks = [118.0 + (i * 0.1) for i in range(15)]
        
    # Fast train LSTM model if not already trained
    if not forecaster.is_trained:
        forecaster.train_lstm_mock(historical_asks)
        
    # Generate forecast
    forecast_results = forecaster.run_forecast(
        historical_rates=historical_asks,
        steps=days,
        m2_expansion_pct=m2_expansion,
        gold_spot_price=gold_spot,
        reserve_requirement_pct=reserve_requirement
    )
    
    # Format dates
    base_date = datetime.datetime.now()
    dates = [(base_date + datetime.timedelta(days=d)).strftime("%Y-%m-%d") for d in forecast_results["forecast_days"]]
    
    # Combine results into Recharts charting payload
    chart_data = []
    for idx, date_str in enumerate(dates):
        chart_data.append({
            "date": date_str,
            "day": forecast_results["forecast_days"][idx],
            "base": forecast_results["base_case"][idx],
            "upper": forecast_results["upper_95"][idx],
            "lower": forecast_results["lower_95"][idx]
        })
        
    return {
        "parameters": {
            "m2_expansion_pct": m2_expansion,
            "gold_spot_price": gold_spot,
            "reserve_requirement_pct": reserve_requirement,
            "steps": days
        },
        "forecast": chart_data
    }
