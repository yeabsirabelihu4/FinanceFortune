import logging
from app.scrapers.base import BaseScraper

logger = logging.getLogger("DashenScraper")

class DashenScraper(BaseScraper):
    def __init__(self):
        super().__init__(
            bank_code="DASHEN",
            bank_name="Dashen Bank",
            base_url="https://dashenbanksc.com/daily-exchange-rates/"
        )

    async def scrape_rates(self) -> dict:
        try:
            html = await self.fetch_html()
            cells = self.parse_with_selectolax(html, ".ex-table td")
            if not cells:
                cells = self.parse_with_bs4(html, "table.table td")
                
            if not cells or len(cells) < 3:
                raise ValueError("DOM structure mismatch or page empty")
                
            rates = {}
            for i in range(0, len(cells) - 2, 3):
                currency = cells[i].strip().upper()
                if currency in ["USD", "EUR", "GBP"]:
                    try:
                        rates[currency] = {
                            "bid": float(cells[i+1]),
                            "ask": float(cells[i+2]),
                            "premium": 0.0
                        }
                    except ValueError:
                        continue
                        
            if not rates:
                raise ValueError("No valid currencies parsed")
            return rates
        except Exception as e:
            logger.warning(f"Failed to scrape Dashen real-time site: {e}. Utilizing fallback interpolation.")
            dashen_last_known = {
                "USD": {"bid": 118.60, "ask": 120.97, "premium": 0.0},
                "EUR": {"bid": 127.70, "ask": 130.25, "premium": 0.0},
                "GBP": {"bid": 151.00, "ask": 154.02, "premium": 0.0},
                "ETB_GOLD": {"bid": 11280.0, "ask": 11910.0, "premium": 440.0}
            }
            return await self.get_fallback_rates(dashen_last_known)
