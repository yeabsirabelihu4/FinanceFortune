import React, { useState, useEffect, useCallback } from "react";
import { MarketTicker, TelemetryItem } from "./components/MarketTicker";
import { ArbitrageMatrix } from "./components/ArbitrageMatrix";
import { SimulationPlayground } from "./components/SimulationPlayground";
import { 
  Building2, Landmark, ShieldCheck, HelpCircle, Layers, Activity, Sparkles, TrendingUp
} from "lucide-react";

export const App: React.FC = () => {
  // Global States
  const [telemetry, setTelemetry] = useState<TelemetryItem[]>([]);
  const [arbitrageData, setArbitrageData] = useState<any>(null);
  const [forecastData, setForecastData] = useState<any[]>([]);
  
  // Controls & Modulators
  const [activeCurrency, setActiveCurrency] = useState("USD");
  const [tradeVolume, setTradeVolume] = useState(10000);
  
  const [m2Expansion, setM2Expansion] = useState(25);
  const [goldSpot, setGoldSpot] = useState(2315);
  const [reserveRequirement, setReserveRequirement] = useState(10);
  const [forecastDays, setForecastDays] = useState(30);

  // Loadings & Sockets
  const [isLoadingMatrix, setIsLoadingMatrix] = useState(true);
  const [isLoadingForecast, setIsLoadingForecast] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState<"connecting" | "connected" | "disconnected">("connecting");

  // Fetch telemetry
  const fetchTelemetry = async () => {
    try {
      const res = await fetch("http://127.0.0.1:8000/api/telemetry");
      const data = await res.json();
      setTelemetry(data);
    } catch (err) {
      console.error("Error fetching telemetry:", err);
    }
  };

  // Fetch arbitrage matrix (cached or dynamic)
  const fetchArbitrage = useCallback(async () => {
    setIsLoadingMatrix(true);
    try {
      const res = await fetch(
        `http://127.0.0.1:8000/api/arbitrage?currency=${activeCurrency}&trade_volume=${tradeVolume}`
      );
      const data = await res.json();
      setArbitrageData(data);
    } catch (err) {
      console.error("Error fetching arbitrage matrix:", err);
    } finally {
      setIsLoadingMatrix(false);
    }
  }, [activeCurrency, tradeVolume]);

  // Fetch forecast data
  const fetchForecast = useCallback(async () => {
    setIsLoadingForecast(true);
    try {
      const res = await fetch(
        `http://127.0.0.1:8000/api/forecast?m2_expansion=${m2Expansion}&gold_spot=${goldSpot}&reserve_requirement=${reserveRequirement}&days=${forecastDays}`
      );
      const data = await res.json();
      setForecastData(data.forecast);
    } catch (err) {
      console.error("Error fetching forecast:", err);
    } finally {
      setIsLoadingForecast(false);
    }
  }, [m2Expansion, goldSpot, reserveRequirement, forecastDays]);

  // Establish WebSocket connection for live telemetry updates
  useEffect(() => {
    let ws: WebSocket;
    let reconnectTimeout: any;

    const connectWebSocket = () => {
      setConnectionStatus("connecting");
      ws = new WebSocket("ws://127.0.0.1:8000/ws/rates");

      ws.onopen = () => {
        setConnectionStatus("connected");
        console.log("WebSocket connection established with FastAPI.");
      };

      ws.onmessage = (event) => {
        if (event.data === "pong") return;
        try {
          const payload = JSON.parse(event.data);
          if (payload.event === "rates_update") {
            console.log("Real-time rate update received via WebSocket. Refreshing matrices...");
            fetchArbitrage();
            fetchTelemetry();
          }
        } catch (e) {
          // Ignore binary/text messages
        }
      };

      ws.onclose = () => {
        setConnectionStatus("disconnected");
        console.log("WebSocket disconnected. Retrying in 5 seconds...");
        reconnectTimeout = setTimeout(connectWebSocket, 5000);
      };

      ws.onerror = (err) => {
        console.error("WebSocket error:", err);
        ws.close();
      };
    };

    connectWebSocket();

    // Initial HTTP requests
    fetchTelemetry();
    
    return () => {
      if (ws) ws.close();
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
    };
  }, []);

  // Trigger arbitrage updates when currency or volume changes
  useEffect(() => {
    fetchArbitrage();
  }, [fetchArbitrage]);

  // Trigger forecast updates when playground sliders adjust
  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      fetchForecast();
    }, 250); // Debounce network updates on sliders to avoid flooding backend
    return () => clearTimeout(delayDebounce);
  }, [fetchForecast]);

  // Quick Stats computations
  const getStats = () => {
    if (!arbitrageData || !arbitrageData.optimal_paths) {
      return { count: 0, peak: 0.0, avg: 0.0 };
    }
    const paths = arbitrageData.optimal_paths;
    const count = paths.length;
    const peak = count > 0 ? paths[0].nys : 0.0;
    const avg = count > 0 ? paths.reduce((acc: number, p: any) => acc + p.nys, 0) / count : 0.0;
    return { count, peak, avg };
  };

  const stats = getStats();

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary flex flex-col">
      {/* Ticker Banner */}
      <MarketTicker telemetry={telemetry} connectionStatus={connectionStatus} />

      {/* Main Container */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 py-8 space-y-8 z-10">
        
        {/* App Title & Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="bg-accent-blue/10 text-accent-blue font-bold px-2 py-0.5 rounded text-[10px] uppercase tracking-wider">
                NBE Directives FXD/01/2024 Compliance
              </span>
              <span className="flex items-center text-[10px] text-text-muted">
                <Activity className="h-3 w-3 mr-1 text-accent-emerald animate-pulse" /> Live Telemetry
              </span>
            </div>
            <h1 className="text-3xl font-black text-white tracking-tight mt-1 flex items-center">
              FinanceFortune
              <span className="text-accent-blue font-light ml-2">Intelligence & Arbitrage</span>
            </h1>
            <p className="text-xs text-text-secondary mt-0.5">
              Consolidated real-time inter-bank spread matrix, friction cost routing, and PyTorch deep-learning macroeconomic projections.
            </p>
          </div>
          
          {/* Central Bank Quick Indicator */}
          <div className="bg-bg-secondary/40 border border-white/5 p-4 rounded-xl flex items-center space-x-3 shrink-0">
            <Landmark className="h-8 w-8 text-accent-amber" />
            <div className="text-left">
              <span className="text-[10px] text-text-muted block font-bold uppercase tracking-wider">Ethiopian Banking System</span>
              <span className="text-xs font-semibold text-white">Post-Liberalization floating exchange rates</span>
            </div>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1 */}
          <div className="bg-bg-secondary p-4 rounded-xl border border-white/5 relative overflow-hidden shadow-lg hover:border-white/10 transition-colors">
            <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block">Arbitrage Anomalies</span>
            <span className="text-2xl font-black text-white mt-1 block">
              {stats.count} <span className="text-xs font-medium text-text-muted">Active paths</span>
            </span>
            <div className="absolute right-4 bottom-4 h-8 w-8 rounded-full bg-accent-blue/10 flex items-center justify-center">
              <Layers className="h-4.5 w-4.5 text-accent-blue" />
            </div>
          </div>
          
          {/* Card 2 */}
          <div className="bg-bg-secondary p-4 rounded-xl border border-white/5 relative overflow-hidden shadow-lg hover:border-white/10 transition-colors">
            <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block">Peak Yield Spread</span>
            <span className="text-2xl font-black text-accent-emerald mt-1 block">
              {stats.peak > 0 ? `+${stats.peak.toFixed(2)}%` : "0.00%"}
            </span>
            <div className="absolute right-4 bottom-4 h-8 w-8 rounded-full bg-accent-emerald/10 flex items-center justify-center">
              <TrendingUp className="h-4.5 w-4.5 text-accent-emerald" />
            </div>
          </div>

          {/* Card 3 */}
          <div className="bg-bg-secondary p-4 rounded-xl border border-white/5 relative overflow-hidden shadow-lg hover:border-white/10 transition-colors">
            <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block">Avg Yield Spread</span>
            <span className="text-2xl font-black text-white mt-1 block">
              {stats.avg > 0 ? `+${stats.avg.toFixed(2)}%` : "0.00%"}
            </span>
            <div className="absolute right-4 bottom-4 h-8 w-8 rounded-full bg-white/5 flex items-center justify-center">
              <Sparkles className="h-4.5 w-4.5 text-text-muted" />
            </div>
          </div>

          {/* Card 4 */}
          <div className="bg-bg-secondary p-4 rounded-xl border border-white/5 relative overflow-hidden shadow-lg hover:border-white/10 transition-colors">
            <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block">Reserve Cap (NBE)</span>
            <span className="text-2xl font-black text-white mt-1 block">
              {reserveRequirement.toFixed(1)}% <span className="text-xs font-medium text-text-muted">Required</span>
            </span>
            <div className="absolute right-4 bottom-4 h-8 w-8 rounded-full bg-accent-amber/10 flex items-center justify-center">
              <Landmark className="h-4.5 w-4.5 text-accent-amber" />
            </div>
          </div>
        </div>

        {/* 2D Arbitrage Matrix Section */}
        {arbitrageData && (
          <ArbitrageMatrix
            data={arbitrageData}
            activeCurrency={activeCurrency}
            setActiveCurrency={setActiveCurrency}
            tradeVolume={tradeVolume}
            setTradeVolume={setTradeVolume}
            isLoading={isLoadingMatrix}
          />
        )}

        {/* ML Simulation Section */}
        <SimulationPlayground
          forecastData={forecastData}
          m2Expansion={m2Expansion}
          setM2Expansion={setM2Expansion}
          goldSpot={goldSpot}
          setGoldSpot={setGoldSpot}
          reserveRequirement={reserveRequirement}
          setGoldSpot={setGoldSpot} // Overwritten by specific parameter setting below
          setReserveRequirement={setReserveRequirement}
          forecastDays={forecastDays}
          setForecastDays={setForecastDays}
          isLoading={isLoadingForecast}
        />

        {/* Informational Policy Context Block */}
        <div className="bg-bg-secondary/20 rounded-xl border border-white/5 p-6 mt-8">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-2 flex items-center">
            <Building2 className="h-4.5 w-4.5 mr-2 text-accent-blue" />
            Historical Context: NBE Directive FXD/01/2024
          </h3>
          <p className="text-xs text-text-secondary leading-relaxed">
            In July 2024, the National Bank of Ethiopia (NBE) introduced the historic Directive FXD/01/2024, shifting the country from a heavily managed crawling peg to a market-determined floating exchange rate regime. This policy decentralizes foreign currency pricing and empowers licensed commercial banks and independent foreign exchange bureaus to bid and ask rates freely. While minimizing the parallel market premiums, this structural reform creates microstructural spreads and spatial arbitrage anomalies across regional liquidity centers, letter-of-credit queues, and gold premiums, which FinanceFortune consolidates and tracks.
          </p>
        </div>

      </main>

      {/* Footer */}
      <footer className="bg-bg-secondary/40 border-t border-white/5 py-4 text-center mt-12">
        <p className="text-[10px] text-text-muted tracking-wide">
          © {new Date().getFullYear()} FinanceFortune Intelligence Framework. All rights reserved. Licensed for Institutional Finance Research.
        </p>
      </footer>
    </div>
  );
};
export default App;
