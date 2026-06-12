import logging
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.db import CurrencyRate, FrictionConfig, Bank

logger = logging.getLogger("FrictionMatrix")

async def calculate_friction_matrix(session: AsyncSession, currency: str = "USD", trade_volume_usd: float = 10000.0) -> dict:
    """
    Computes a 2D matrix of Net Yield Spreads (NYS) across all commercial banks/bureaus.
    
    Formula:
      Initial Capital (ETB) = trade_volume_usd * Ask_Source
      Wire Fee (ETB) = fixed inter-bank fee
      Transfer Tax (ETB) = Initial Capital * transfer_tax_pct
      Final Proceeds (ETB) = trade_volume_usd * Bid_Target
      Net Profit (ETB) = Final Proceeds - Initial Capital - Wire Fee - Transfer Tax
      NYS (%) = Net Profit / Initial Capital
    """
    # 1. Fetch latest rates for each active bank
    # Subquery to get the latest timestamp for each bank-currency pair
    latest_rates_sub = (
        select(
            CurrencyRate.bank_code,
            CurrencyRate.currency,
            CurrencyRate.bid,
            CurrencyRate.ask,
            CurrencyRate.premium,
            CurrencyRate.timestamp
        )
        .distinct(CurrencyRate.bank_code, CurrencyRate.currency)
        .order_by(CurrencyRate.bank_code, CurrencyRate.currency, CurrencyRate.timestamp.desc())
    ).subquery()
    
    query = select(latest_rates_sub).where(latest_rates_sub.c.currency == currency)
    rates_result = await session.execute(query)
    rates_rows = rates_result.all()
    
    rates_map = {
        row.bank_code: {
            "bid": float(row.bid),
            "ask": float(row.ask),
            "premium": float(row.premium),
            "timestamp": row.timestamp.isoformat()
        } for row in rates_rows
    }
    
    # 2. Fetch all friction configurations
    friction_query = select(FrictionConfig)
    friction_result = await session.execute(friction_query)
    frictions = friction_result.scalars().all()
    
    friction_map = {}
    for f in frictions:
        friction_map[(f.source_bank, f.target_bank)] = {
            "wire_fee": float(f.wire_fee),
            "transfer_tax_pct": float(f.transfer_tax_pct),
            "clearing_hours": float(f.clearing_hours),
            "compliance_limit": float(f.compliance_limit)
        }
        
    # 3. Fetch active bank list
    bank_query = select(Bank).where(Bank.is_active == True)
    bank_result = await session.execute(bank_query)
    banks = bank_result.scalars().all()
    bank_codes = [b.code for b in banks]
    bank_names = {b.code: b.name for b in banks}

    # 4. Construct Matrix & identify arbitrage paths
    matrix = {}
    arbitrage_paths = []
    
    for src in bank_codes:
        matrix[src] = {}
        for tgt in bank_codes:
            if src == tgt:
                matrix[src][tgt] = {
                    "raw_spread": 0.0,
                    "nys": 0.0,
                    "profitable": False,
                    "reason": "Self-comparison"
                }
                continue
                
            src_rates = rates_map.get(src)
            tgt_rates = rates_map.get(tgt)
            
            if not src_rates or not tgt_rates:
                matrix[src][tgt] = {
                    "raw_spread": 0.0,
                    "nys": 0.0,
                    "profitable": False,
                    "reason": "Missing rate data"
                }
                continue
                
            ask_source = src_rates["ask"]
            bid_target = tgt_rates["bid"]
            
            if ask_source <= 0:
                matrix[src][tgt] = {
                    "raw_spread": 0.0,
                    "nys": 0.0,
                    "profitable": False,
                    "reason": "Zero ask rate"
                }
                continue

            # Calculate raw spread
            raw_spread = (bid_target - ask_source) / ask_source
            
            # Fetch friction parameters
            friction = friction_map.get((src, tgt), {
                "wire_fee": 50.0,
                "transfer_tax_pct": 0.005,
                "clearing_hours": 2.0,
                "compliance_limit": 1000000.0
            })
            
            wire_fee = friction["wire_fee"]
            tax_pct = friction["transfer_tax_pct"]
            clearing = friction["clearing_hours"]
            limit = friction["compliance_limit"]
            
            # Financial calculations
            initial_capital_etb = trade_volume_usd * ask_source
            wire_fee_etb = wire_fee
            tax_etb = initial_capital_etb * tax_pct
            
            final_proceeds_etb = trade_volume_usd * bid_target
            net_profit_etb = final_proceeds_etb - initial_capital_etb - wire_fee_etb - tax_etb
            nys = net_profit_etb / initial_capital_etb
            
            # Compliance and transaction validation
            profitable = nys > 0 and initial_capital_etb <= limit
            
            cell_data = {
                "raw_spread": round(raw_spread * 100, 4), # Percentage
                "nys": round(nys * 100, 4),               # Percentage
                "wire_fee": wire_fee,
                "tax_pct": tax_pct * 100,
                "clearing_hours": clearing,
                "compliance_limit": limit,
                "profitable": profitable,
                "ask_source": ask_source,
                "bid_target": bid_target,
                "net_profit_etb": round(net_profit_etb, 2)
            }
            
            matrix[src][tgt] = cell_data
            
            if profitable:
                arbitrage_paths.append({
                    "source_code": src,
                    "source_name": bank_names[src],
                    "target_code": tgt,
                    "target_name": bank_names[tgt],
                    "ask_source": ask_source,
                    "bid_target": bid_target,
                    "raw_spread": round(raw_spread * 100, 2),
                    "nys": round(nys * 100, 2),
                    "net_profit_etb": round(net_profit_etb, 2),
                    "clearing_hours": clearing,
                    "compliance_limit": limit
                })
                
    # Sort arbitrage paths by highest Net Yield Spread
    arbitrage_paths.sort(key=lambda x: x["nys"], reverse=True)
    
    return {
        "currency": currency,
        "trade_volume_usd": trade_volume_usd,
        "banks": [{ "code": b.code, "name": b.name } for b in banks],
        "matrix": matrix,
        "optimal_paths": arbitrage_paths
    }
