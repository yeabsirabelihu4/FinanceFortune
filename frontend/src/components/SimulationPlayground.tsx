import React, { useState, useEffect } from "react";
import { 
  LineChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend 
} from "recharts";
import { Sliders, LineChart as ChartIcon, HelpCircle, ShieldCheck } from "lucide-react";

interface ForecastDataPoint {
  date: string;
  day: number;
  base: number;
  upper: number;
  lower: number;
}

interface SimulationPlaygroundProps {
  forecastData: ForecastDataPoint[];
  m2Expansion: number;
  setM2Expansion: (val: number) => void;
  goldSpot: number;
  setGoldSpot: (val: number) => void;
  reserveRequirement: number;
  setReserveRequirement: (val: number) => void;
  forecastDays: number;
  setForecastDays: (val: number) => void;
  isLoading: boolean;
}

export const SimulationPlayground: React.FC<SimulationPlaygroundProps> = ({
  forecastData,
  m2Expansion,
  setM2Expansion,
  goldSpot,
  setGoldSpot,
  reserveRequirement,
  setReserveRequirement,
  forecastDays,
  setForecastDays,
  isLoading
}) => {
  const [activeTab, setActiveTab] = useState<"chart" | "parameters">("chart");

  // Custom tooltips for premium chart design
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-bg-secondary border border-white/10 p-3 rounded-lg shadow-xl backdrop-blur-md">
          <p className="text-xs font-bold text-text-muted mb-2">{label}</p>
          <div className="space-y-1 text-xs">
            <div className="flex justify-between space-x-8">
              <span className="text-text-secondary">Base Projection:</span>
              <span className="font-bold text-accent-blue">{payload[0].value.toFixed(2)} ETB</span>
            </div>
            <div className="flex justify-between space-x-8">
              <span className="text-text-secondary">Upper 95% Bound:</span>
              <span className="font-bold text-accent-amber">{payload[1]?.value[1]?.toFixed(2)} ETB</span>
            </div>
            <div className="flex justify-between space-x-8">
              <span className="text-text-secondary">Lower 95% Bound:</span>
              <span className="font-bold text-accent-emerald">{payload[1]?.value[0]?.toFixed(2)} ETB</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="glass-panel p-6 shadow-2xl w-full max-w-[1600px] mx-auto mt-6">
      
      {/* Panel Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 pb-4 border-b border-white/5 gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center">
            <Sliders className="h-5 w-5 mr-2 text-accent-amber" />
            Macroeconomic Simulation Playground
          </h2>
          <p className="text-xs text-text-secondary mt-1">
            Simulate central bank interventions, credit contractions, and external commodity pressures to forecast currency directions.
          </p>
        </div>
        
        {/* Quick parameters view */}
        <div className="flex items-center space-x-3 text-xs shrink-0">
          <span className="font-semibold text-text-secondary">Active Model:</span>
          <span className="bg-accent-blue/10 text-accent-blue px-2.5 py-0.5 rounded-full font-bold flex items-center">
            <ShieldCheck className="h-3 w-3 mr-1" />
            Hybrid SARIMAX-LSTM (PyTorch)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Side: Simulation Controls */}
        <div className="lg:col-span-1 bg-bg-secondary/50 p-5 rounded-xl border border-white/5 space-y-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center">
              <Sliders className="h-4 w-4 mr-2 text-text-muted" />
              Policy Modulators
            </h3>
            
            <div className="space-y-5">
              {/* M2 Money Supply Slider */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-text-secondary flex items-center">
                    M2 Money Supply Growth
                    <HelpCircle className="h-3.5 w-3.5 ml-1 text-text-muted hover:text-white cursor-pointer" title="Annual broad money supply growth. Higher values represent inflationary expansion." />
                  </span>
                  <span className="text-accent-amber font-bold">{m2Expansion}% y/y</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="50"
                  step="1"
                  value={m2Expansion}
                  onChange={(e) => setM2Expansion(parseInt(e.target.value))}
                  className="w-full h-1 bg-bg-primary rounded-lg appearance-none cursor-pointer accent-accent-amber"
                />
                <div className="flex justify-between text-[10px] text-text-muted">
                  <span>10% (Contraction)</span>
                  <span>50% (Hyperinflation)</span>
                </div>
              </div>

              {/* International Gold Spot Price Slider */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-text-secondary flex items-center">
                    Gold Spot Price (XAU/USD)
                    <HelpCircle className="h-3.5 w-3.5 ml-1 text-text-muted hover:text-white cursor-pointer" title="Global gold commodity spot valuation. High prices increase central bank foreign reserve backings." />
                  </span>
                  <span className="text-accent-blue font-bold">${goldSpot.toLocaleString()}</span>
                </div>
                <input
                  type="range"
                  min="1800"
                  max="3000"
                  step="20"
                  value={goldSpot}
                  onChange={(e) => setGoldSpot(parseInt(e.target.value))}
                  className="w-full h-1 bg-bg-primary rounded-lg appearance-none cursor-pointer accent-accent-blue"
                />
                <div className="flex justify-between text-[10px] text-text-muted">
                  <span>$1,800 (Low Demand)</span>
                  <span>$3,000 (Strong Reserves)</span>
                </div>
              </div>

              {/* NBE Reserve Requirement Slider */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-text-secondary flex items-center">
                    Reserve Requirement Ratio
                    <HelpCircle className="h-3.5 w-3.5 ml-1 text-text-muted hover:text-white cursor-pointer" title="Commercial bank reserve requirements set by NBE. Increasing this Contracts liquidity." />
                  </span>
                  <span className="text-accent-emerald font-bold">{reserveRequirement}%</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="25"
                  step="0.5"
                  value={reserveRequirement}
                  onChange={(e) => setReserveRequirement(parseFloat(e.target.value))}
                  className="w-full h-1 bg-bg-primary rounded-lg appearance-none cursor-pointer accent-accent-emerald"
                />
                <div className="flex justify-between text-[10px] text-text-muted">
                  <span>5% (Expansionary)</span>
                  <span>25% (Restrictive)</span>
                </div>
              </div>

              {/* Forecast Horizon Slider */}
              <div className="space-y-2 pt-2 border-t border-white/5">
                <div className="flex justify-between text-xs font-semibold">
                  <span className="text-text-secondary">Forecast Horizon</span>
                  <span className="text-white font-bold">{forecastDays} Days</span>
                </div>
                <input
                  type="range"
                  min="7"
                  max="60"
                  step="1"
                  value={forecastDays}
                  onChange={(e) => setForecastDays(parseInt(e.target.value))}
                  className="w-full h-1 bg-bg-primary rounded-lg appearance-none cursor-pointer accent-white"
                />
                <div className="flex justify-between text-[10px] text-text-muted">
                  <span>7 Days</span>
                  <span>60 Days (Max Horizon)</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/5 text-[10px] text-text-muted">
            <p className="leading-relaxed">
              * The simulation chart renders the combined output of the Econometric SARIMAX and deep LSTM sequence model. Projections assume structural float stability margins and reflect inter-horizon covariance weights.
            </p>
          </div>
        </div>

        {/* Right Side: Forecast Visualization Chart */}
        <div className="lg:col-span-2 bg-bg-secondary/35 p-5 rounded-xl border border-white/5 min-h-[400px] relative flex flex-col justify-between">
          
          {isLoading && (
            <div className="absolute inset-0 bg-bg-primary/50 backdrop-blur-sm z-30 flex items-center justify-center rounded-xl">
              <div className="flex flex-col items-center space-y-2">
                <div className="h-8 w-8 border-4 border-accent-amber border-t-transparent rounded-full animate-spin" />
                <span className="text-xs text-text-secondary font-medium">Recomputing sequence paths...</span>
              </div>
            </div>
          )}

          {/* Chart Header */}
          <div className="flex justify-between items-center mb-4">
            <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center">
              <ChartIcon className="h-4 w-4 mr-1.5 text-accent-blue" />
              USD / ETB Projected Trajectory
            </span>
            <div className="flex space-x-4 text-[10px] text-text-secondary">
              <span className="flex items-center"><span className="h-2.5 w-2.5 rounded bg-accent-blue/30 inline-block mr-1" /> Base projection</span>
              <span className="flex items-center"><span className="h-2.5 w-2.5 rounded bg-accent-amber/10 border border-dashed border-accent-amber/30 inline-block mr-1" /> 95% Confidence Interval</span>
            </div>
          </div>

          {/* Recharts Wrapper */}
          <div className="flex-1 w-full min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={forecastData}
                margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  {/* Shading gradient for confidence interval */}
                  <linearGradient id="confidenceBand" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.07} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.06} />
                <XAxis 
                  dataKey="date" 
                  stroke="#64748b" 
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis 
                  stroke="#64748b" 
                  fontSize={10} 
                  domain={["auto", "auto"]}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `${val.toFixed(1)}`}
                />
                <Tooltip content={<CustomTooltip />} />
                
                {/* Translucent confidence interval band */}
                <Area
                  name="Confidence Band"
                  type="monotone"
                  dataKey={(row) => [row.lower, row.upper]}
                  stroke="#f59e0b"
                  strokeWidth={1}
                  strokeDasharray="4 4"
                  strokeOpacity={0.4}
                  fill="url(#confidenceBand)"
                />
                
                {/* Center basecase line */}
                <Line
                  name="Base Case"
                  type="monotone"
                  dataKey="base"
                  stroke="#3b82f6"
                  strokeWidth={3}
                  dot={false}
                  activeDot={{ r: 6, stroke: "#080c14", strokeWidth: 2 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        
      </div>
    </div>
  );
};
export default SimulationPlayground;
