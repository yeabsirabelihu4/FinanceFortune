import React, { useEffect, useState, useRef } from "react";
import { TrendingUp, TrendingDown, RefreshCw, Zap } from "lucide-react";

export interface TelemetryItem {
  key: string;
  value: number;
  change: number;
  change_pct: number;
  timestamp: string;
}

interface MarketTickerProps {
  telemetry: TelemetryItem[];
  connectionStatus: "connecting" | "connected" | "disconnected";
}

export const MarketTicker: React.FC<MarketTickerProps> = ({ telemetry, connectionStatus }) => {
  const [prevValues, setPrevValues] = useState<Record<string, number>>({});
  const [flashStates, setFlashStates] = useState<Record<string, "green" | "amber" | null>>({});

  useEffect(() => {
    const newFlashStates: Record<string, "green" | "amber" | null> = {};
    let hasChanges = false;

    telemetry.forEach((item) => {
      const prevVal = prevValues[item.key];
      if (prevVal !== undefined && prevVal !== item.value) {
        newFlashStates[item.key] = item.value > prevVal ? "green" : "amber";
        hasChanges = true;
      }
    });

    if (hasChanges) {
      setFlashStates((prev) => ({ ...prev, ...newFlashStates }));
      // Save new values
      const newValues = { ...prevValues };
      telemetry.forEach((item) => {
        newValues[item.key] = item.value;
      });
      setPrevValues(newValues);

      // Clear flashes after 1.5s
      const timer = setTimeout(() => {
        setFlashStates({});
      }, 1500);
      return () => clearTimeout(timer);
    } else if (Object.keys(prevValues).length === 0 && telemetry.length > 0) {
      // Initialize prev values
      const initialValues: Record<string, number> = {};
      telemetry.forEach((item) => {
        initialValues[item.key] = item.value;
      });
      setPrevValues(initialValues);
    }
  }, [telemetry]);

  const formatKeyName = (key: string) => {
    switch (key) {
      case "NBE_INDICATIVE":
        return "NBE USD Official";
      case "PARALLEL_USD":
        return "USD Parallel Rate";
      case "PARALLEL_EUR":
        return "EUR Parallel Rate";
      case "GOLD_SPOT":
        return "Gold Spot XAU/USD";
      default:
        return key.replace(/_/g, " ");
    }
  };

  const formatValue = (key: string, value: number) => {
    if (key === "GOLD_SPOT") {
      return `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    return `${value.toFixed(2)} ETB`;
  };

  return (
    <div className="w-full relative z-40 bg-bg-primary/95 border-b border-white/5 backdrop-blur-md">
      <div className="max-w-[1600px] mx-auto px-4 py-2 flex items-center justify-between">
        
        {/* Status Indicator */}
        <div className="flex items-center space-x-2 border-r border-white/10 pr-4 mr-4 shrink-0">
          <div className={`h-2.5 w-2.5 rounded-full ${
            connectionStatus === "connected" ? "bg-accent-emerald animate-pulse" :
            connectionStatus === "connecting" ? "bg-accent-amber animate-pulse" :
            "bg-accent-crimson"
          }`} />
          <span className="text-xs font-semibold tracking-wider text-text-secondary uppercase">
            {connectionStatus === "connected" ? "Telemetry Live" : 
             connectionStatus === "connecting" ? "Syncing..." : "Offline"}
          </span>
        </div>

        {/* Ticker Window */}
        <div className="flex-1 overflow-hidden relative mr-4">
          <div className="flex space-x-12 animate-[ticker-scroll_35s_linear_infinite] hover:[animation-play-state:paused]">
            {/* Render items twice for continuous scroll */}
            {[...telemetry, ...telemetry].map((item, idx) => {
              const isPositive = item.change >= 0;
              const flash = flashStates[item.key];
              const flashClass = flash === "green" 
                ? "bg-accent-emerald/20 text-accent-emerald ring-1 ring-accent-emerald/30" 
                : flash === "amber" 
                ? "bg-accent-amber/20 text-accent-amber ring-1 ring-accent-amber/30" 
                : "";

              return (
                <div 
                  key={`${item.key}-${idx}`} 
                  className={`inline-flex items-center space-x-3 px-3 py-1 rounded-md transition-all duration-300 ${flashClass}`}
                >
                  <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
                    {formatKeyName(item.key)}:
                  </span>
                  <span className="text-sm font-bold text-white tracking-tight">
                    {formatValue(item.key, item.value)}
                  </span>
                  
                  <span className={`inline-flex items-center text-xs font-semibold ${
                    isPositive ? "text-accent-emerald" : "text-accent-crimson"
                  }`}>
                    {isPositive ? (
                      <TrendingUp className="h-3 w-3 mr-0.5" />
                    ) : (
                      <TrendingDown className="h-3 w-3 mr-0.5" />
                    )}
                    {isPositive ? "+" : ""}
                    {item.change_pct.toFixed(2)}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action / Help banner */}
        <div className="shrink-0 flex items-center space-x-2 text-xs text-text-muted">
          <Zap className="h-3.5 w-3.5 text-accent-amber animate-pulse" />
          <span className="font-medium">ETB Float Mode Active</span>
        </div>
      </div>
    </div>
  );
};
export default MarketTicker;
