# FinanceFortune: Intelligence & Arbitrage Scanner

FinanceFortune is an enterprise-grade, institutional-grade digital framework designed to consolidate, analyze, and forecast the microstructural trends of the Ethiopian financial market. It aggregates foreign exchange rates from 20+ commercial banks, calculates transaction-friction-adjusted Net Yield Spreads (NYS), and runs machine learning-based macroeconomic simulation forecasts.

## 🚀 Key Features

1. **High-Density Market Ticker**: Displays live tracking indexes, indicative central bank rates, and real-time parallel market proxies with micro-animations.
2. **Inter-Bank Spread Matrix**: A dynamic 2D cross-reference matrix computing Net Yield Spreads (NYS) with optimal arbitrage paths highlighted in emerald green.
3. **Macroeconomic Simulation Playground**: An interactive simulation terminal with sliders (money supply expansion, gold spot prices, reserve requirements) charting forward-looking currency estimations with confidence intervals.
4. **Asynchronous Scraping Engine**: Resilient, non-blocking scraper utilizing `asyncio`, `httpx`, and `selectolax` fallback parsers with user-agent rotation and delay jitter.
5. **Quantitative Friction Matrix Core**: Permutes all commercial bank bid-ask options and factors in transfer fees, taxes, compliance limits, and clearing times.
6. **Econometric & Deep Learning Forecast Pipeline**: Combined SARIMAX & PyTorch LSTM networks modeling inflation and rate trajectories.

## 🛠️ Tech Stack

- **Frontend**: React 18+, TypeScript, Vite, Tailwind CSS, Shadcn/UI, Recharts.
- **Backend**: FastAPI (Python 3.12+), WebSocket Gateway, PostgreSQL (v18), TimescaleDB.
- **Libraries**: PyTorch, Statsmodels, Pandas, NumPy, httpx, selectolax.

## 📦 Getting Started

### Prerequisites
- Python 3.12+
- Node.js v24+ & npm v11+
- PostgreSQL 18

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/yeabsirabelihu4/FinanceFortune.git
   cd FinanceFortune
   ```

2. **Backend Setup**:
   ```bash
   cd backend
   python -m venv venv
   # Windows
   .\venv\Scripts\activate
   pip install -r requirements.txt
   cp .env.example .env
   uvicorn app.main:app --reload
   ```

3. **Frontend Setup**:
   ```bash
   cd ../frontend
   npm install
   npm run dev
   ```
