import logging
from app.scrapers.base import BaseScraper

logger = logging.getLogger("AwashScraper")

class AwashScraper(BaseScraper):
    def __init__(self):
        super().__init__(
            bank_code="AWASH",
            bank_name="Awash Bank",
            base_url="https://awashbank.com/exchange-rates/"
        )

    async def scrape_rates(self) -> dict:
        try:
            html = await self.fetch_html()
            cells = self.parse_with_selectolax(html, ".rate-table td")
            if not cells:
                cells = self.parse_with_bs4(html, ".wp-block-table td")
                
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
            logger.warning(f"Failed to scrape Awash real-time site: {e}. Utilizing fallback interpolation.")
            awash_last_known = {
                "USD": {"bid": 118.90, "ask": 121.28, "premium": 0.0},
                "EUR": {"bid": 128.00, "ask": 130.56, "premium": 0.0},
                "GBP": {"bid": 151.40, "ask": 154.43, "premium": 0.0},
                "ETB_GOLD": {"bid": 11300.0, "ask": 11950.0, "premium": 480.0}
            }
            return await self.get_fallback_rates(awash_last_known)
