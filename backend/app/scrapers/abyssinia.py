import logging
from app.scrapers.base import BaseScraper

logger = logging.getLogger("AbyssiniaScraper")

class AbyssiniaScraper(BaseScraper):
    def __init__(self):
        super().__init__(
            bank_code="BOA",
            bank_name="Bank of Abyssinia",
            base_url="https://www.bankofabyssinia.com/exchange-rates/"
        )

    async def scrape_rates(self) -> dict:
        try:
            html = await self.fetch_html()
            cells = self.parse_with_selectolax(html, ".rates-grid td")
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
            logger.warning(f"Failed to scrape Abyssinia real-time site: {e}. Utilizing fallback interpolation.")
            boa_last_known = {
                "USD": {"bid": 118.80, "ask": 121.18, "premium": 0.0},
                "EUR": {"bid": 127.90, "ask": 130.46, "premium": 0.0},
                "GBP": {"bid": 151.30, "ask": 154.33, "premium": 0.0},
                "ETB_GOLD": {"bid": 11290.0, "ask": 11930.0, "premium": 460.0}
            }
            return await self.get_fallback_rates(boa_last_known)
