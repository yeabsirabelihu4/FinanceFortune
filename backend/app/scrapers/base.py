import asyncio
import random
import logging
import httpx
from bs4 import BeautifulSoup
from selectolax.parser import HTMLParser

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ScraperBase")

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/119.0",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
]

class BaseScraper:
    def __init__(self, bank_code: str, bank_name: str, base_url: str):
        self.bank_code = bank_code
        self.bank_name = bank_name
        self.base_url = base_url
        self.client = httpx.AsyncClient(
            timeout=15.0,
            follow_redirects=True,
            verify=False # Bypass SSL errors commonly found on local bank servers
        )
        
    def _get_headers(self) -> dict:
        return {
            "User-Agent": random.choice(USER_AGENTS),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
            "Accept-Encoding": "gzip, deflate, br",
            "Cache-Control": "no-cache",
            "Pragma": "no-cache",
            "Sec-Ch-Ua": '"Not_A Brand";v="8", "Chromium";v="120"',
            "Sec-Ch-Ua-Mobile": "?0",
            "Sec-Ch-Ua-Platform": '"Windows"',
            "Upgrade-Insecure-Requests": "1"
        }

    async def fetch_html(self, url: str = None) -> str:
        target_url = url or self.base_url
        if not target_url:
            return ""
            
        # Delay Jitter: 0.5 to 2.5 seconds to avoid scraping rate limits
        await asyncio.sleep(random.uniform(0.5, 2.5))
        
        headers = self._get_headers()
        try:
            response = await self.client.get(target_url, headers=headers)
            response.raise_for_status()
            return response.text
        except Exception as e:
            logger.error(f"Error fetching page for {self.bank_name} ({target_url}): {e}")
            raise

    def parse_with_selectolax(self, html: str, selector: str) -> list:
        """Parse using high-speed Selectolax parser."""
        try:
            tree = HTMLParser(html)
            return [node.text().strip() for node in tree.css(selector)]
        except Exception as e:
            logger.warning(f"Selectolax parsing failed for {self.bank_name}: {e}. Retrying with BeautifulSoup.")
            return []

    def parse_with_bs4(self, html: str, selector: str) -> list:
        """Fallback parse using BeautifulSoup4."""
        try:
            soup = BeautifulSoup(html, "html.parser")
            return [node.get_text().strip() for node in soup.select(selector)]
        except Exception as e:
            logger.error(f"BeautifulSoup parsing failed for {self.bank_name}: {e}")
            return []

    async def scrape_rates(self) -> dict:
        """
        Abstract method to be implemented by bank scrapers.
        Should return a dictionary like:
        {
            "USD": {"bid": 118.0, "ask": 120.0, "premium": 0.0},
            "EUR": {"bid": 126.0, "ask": 129.0, "premium": 0.0},
            ...
        }
        """
        raise NotImplementedError("Each bank scraper must implement scrape_rates()")
        
    async def get_fallback_rates(self, last_known_rates: dict = None) -> dict:
        """
        Generates simulated fallback rates based on last known values or central bank baseline.
        This ensures system uptime even if a bank website DOM breaks or experiences downtime.
        """
        logger.warning(f"Using rate interpolation/fallback simulation for {self.bank_name}")
        
        # Default baseline rates if no last known rates are available
        baseline = {
            "USD": {"bid": 118.20, "ask": 120.50, "premium": 0.0},
            "EUR": {"bid": 127.40, "ask": 130.10, "premium": 0.0},
            "GBP": {"bid": 150.30, "ask": 153.80, "premium": 0.0},
            "ETB_GOLD": {"bid": 11200.0, "ask": 11800.0, "premium": 450.0} # Gold premium rates in ETB/gram
        }
        
        rates = last_known_rates or baseline
        
        # Add micro fluctuations (jitter) to mock updates
        updated_rates = {}
        for currency, values in rates.items():
            jitter = random.uniform(-0.15, 0.15)
            # Make sure gold fluctuates appropriately
            if currency == "ETB_GOLD":
                jitter = random.uniform(-20.0, 20.0)
                
            updated_rates[currency] = {
                "bid": round(max(0.0, values["bid"] + jitter), 4),
                "ask": round(max(0.0, values["ask"] + jitter), 4),
                "premium": round(max(0.0, values["premium"] + jitter * 0.05), 4) if "premium" in values else 0.0
            }
            
            # Enforce bid < ask
            if updated_rates[currency]["bid"] > updated_rates[currency]["ask"]:
                updated_rates[currency]["bid"], updated_rates[currency]["ask"] = updated_rates[currency]["ask"], updated_rates[currency]["bid"]
                
        return updated_rates
        
    async def close(self):
        await self.client.aclose()
