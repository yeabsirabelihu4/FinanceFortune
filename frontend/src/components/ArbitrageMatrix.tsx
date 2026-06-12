import React, { useState } from "react";
import { ArrowRight, Info, Coins, ShieldAlert, Clock, ArrowRightLeft } from "lucide-react";

interface MatrixCell {
  raw_spread: number;
  nys: number;
  wire_fee: number;
  tax_pct: number;
  clearing_hours: number;
  compliance_limit: number;
  profitable: boolean;
  ask_source: number;
  bid_target: number;
  net_profit_etb: number;
  reason?: string;
}

interface BankInfo {
  code: string;
  name: string;
}

interface ArbitrageData {
  currency: string;
  trade_volume_usd: number;
  banks: BankInfo[];
  matrix: Record<string, Record<string, MatrixCell>>;
  optimal_paths: Array<{
    source_code: string;
    source_name: string;
    target_code: string;
    target_name: string;
    ask_source: number;
    bid_target: number;
    raw_spread: number;
    nys: number;
    net_profit_etb: number;
    clearing_hours: number;
    compliance_limit: number;
  }>;
}

interface ArbitrageMatrixProps {
  data: ArbitrageData;
  activeCurrency: string;
  setActiveCurrency: (curr: string) => void;
  tradeVolume: number;
  setTradeVolume: (vol: number) => void;
  isLoading: boolean;
}

export const ArbitrageMatrix: React.FC<ArbitrageMatrixProps> = ({
  data,
  activeCurrency,
  setActiveCurrency,
  tradeVolume,
  setTradeVolume,
  isLoading
}) => {
  const [selectedPair, setSelectedPair] = useState<{ src: string; tgt: string } | null>(null);

  const handleCellClick = (src: string, tgt: string) => {
    if (src === tgt) return;
    setSelectedPair({ src, tgt });
  };

  const getCellDetail = () => {
    if (!selectedPair || !data.matrix[selectedPair.src]) return null;
    const cell = data.matrix[selectedPair.src][selectedPair.tgt];
    const srcBankName = data.banks.find(b => b.code === selectedPair.src)?.name || selectedPair.src;
    const tgtBankName = data.banks.find(b => b.code === selectedPair.tgt)?.name || selectedPair.tgt;
    return { cell, srcBankName, tgtBankName };
  };

  const selectedPairDetail = getCellDetail();

  return (
    <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 w-full max-w-[1600px] mx-auto">
      
      {/* 2D Grid and Controls */}
      <div className="xl:col-span-3 glass-panel p-6 shadow-2xl relative overflow-hidden flex flex-col">
        {/* Panel Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 pb-4 border-b border-white/5 gap-4">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center">
              <ArrowRightLeft className="h-5 w-5 mr-2 text-accent-blue" />
              Inter-Bank Spread Matrix
            </h2>
            <p className="text-xs text-text-secondary mt-1">
              Permutation matrix matching Source (Buy) ask rate against Target (Sell) bid rate.
            </p>
          </div>
          
          {/* Controls */}
          <div className="flex items-center space-x-4 shrink-0">
            {/* Currency Selectors */}
            <div className="flex bg-bg-primary p-1 rounded-lg border border-white/5">
              {["USD", "EUR", "GBP", "ETB_GOLD"].map((curr) => (
                <button
                  key={curr}
                  onClick={() => {
                    setActiveCurrency(curr);
                    setSelectedPair(null);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                    activeCurrency === curr 
                      ? "bg-accent-blue text-white shadow-md" 
                      : "text-text-secondary hover:text-white"
                  }`}
                >
                  {curr === "ETB_GOLD" ? "Gold Premium" : curr}
                </button>
              ))}
            </div>
            
            {/* Volume Input */}
            <div className="flex flex-col">
              <label className="text-[10px] text-text-muted font-bold uppercase tracking-wider mb-1">
                Volume {activeCurrency === "ETB_GOLD" ? "(Grams)" : "($)"}
              </label>
              <input
                type="number"
                value={tradeVolume}
                onChange={(e) => setTradeVolume(Math.max(1, parseFloat(e.target.value) || 0))}
                className="w-28 bg-bg-primary text-white border border-white/10 rounded-md px-2 py-1 text-xs font-bold focus:outline-none focus:border-accent-blue"
              />
            </div>
          </div>
        </div>

        {/* Matrix Grid Scroll Area */}
        <div className="flex-1 overflow-auto rounded-lg border border-white/5 bg-bg-primary/50 relative min-h-[400px]">
          {isLoading && (
            <div className="absolute inset-0 bg-bg-primary/60 backdrop-blur-sm z-30 flex items-center justify-center">
              <div className="flex flex-col items-center space-y-2">
                <div className="h-8 w-8 border-4 border-accent-blue border-t-transparent rounded-full animate-spin" />
                <span className="text-xs text-text-secondary font-medium">Recomputing spreads...</span>
              </div>
            </div>
          )}
          
          <table className="w-full text-left border-collapse text-xs select-none">
            <thead>
              <tr className="bg-bg-tertiary/70 border-b border-white/5">
                <th className="p-3 text-text-muted font-bold tracking-wider uppercase border-r border-white/5 sticky left-0 bg-bg-secondary z-10 w-36">
                  Source \ Target
                </th>
                {data.banks.map((b) => (
                  <th key={b.code} className="p-3 text-text-secondary font-bold tracking-wider uppercase min-w-[90px] text-center border-r border-white/5">
                    {b.code}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.banks.map((srcBank) => (
                <tr key={srcBank.code} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                  {/* Row Header (sticky) */}
                  <td className="p-3 font-semibold text-text-secondary bg-bg-secondary sticky left-0 z-10 border-r border-white/5 flex flex-col justify-center">
                    <span className="truncate max-w-[130px] font-bold text-white">{srcBank.code}</span>
                    <span className="text-[10px] text-text-muted truncate max-w-[130px]">{srcBank.name}</span>
                  </td>
                  
                  {data.banks.map((tgtBank) => {
                    const isSelf = srcBank.code === tgtBank.code;
                    const cell = data.matrix[srcBank.code]?.[tgtBank.code];
                    
                    if (isSelf) {
                      return (
                        <td key={tgtBank.code} className="p-3 bg-bg-primary/20 border-r border-white/5 text-center text-text-muted font-semibold">
                          —
                        </td>
                      );
                    }
                    
                    if (!cell) {
                      return (
                        <td key={tgtBank.code} className="p-3 border-r border-white/5 text-center text-text-muted">
                          N/A
                        </td>
                      );
                    }

                    const isSelected = selectedPair?.src === srcBank.code && selectedPair?.tgt === tgtBank.code;
                    
                    return (
                      <td
                        key={tgtBank.code}
                        onClick={() => handleCellClick(srcBank.code, tgtBank.code)}
                        className={`p-3 border-r border-white/5 text-center cursor-pointer transition-all ${
                          cell.profitable
                            ? "bg-accent-emerald/10 hover:bg-accent-emerald/20 text-accent-emerald font-bold glow-emerald" 
                            : "hover:bg-white/[0.05] text-text-secondary"
                        } ${isSelected ? "ring-2 ring-accent-blue ring-inset z-20" : ""}`}
                      >
                        <div className="flex flex-col items-center">
                          <span className="text-sm font-bold">
                            {cell.nys > 0 ? "+" : ""}{cell.nys.toFixed(2)}%
                          </span>
                          <span className="text-[9px] text-text-muted mt-0.5">
                            Raw: {cell.raw_spread.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {/* Transaction Detail Panel (Appears at the bottom when a cell is selected) */}
        {selectedPairDetail && (
          <div className="mt-6 p-4 rounded-lg bg-bg-secondary/70 border border-white/5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-all duration-300">
            <div className="flex-1">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold text-accent-blue px-2 py-0.5 rounded bg-accent-blue/10 uppercase">
                  Friction Breakdown
                </span>
                <h4 className="text-sm font-bold text-white">
                  {selectedPairDetail.srcBankName} → {selectedPairDetail.tgtBankName}
                </h4>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3">
                <div>
                  <span className="text-[10px] text-text-muted block">Buy Rate (Ask)</span>
                  <span className="text-xs font-semibold text-white">
                    {selectedPairDetail.cell.ask_source.toFixed(2)} ETB
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-text-muted block">Sell Rate (Bid)</span>
                  <span className="text-xs font-semibold text-white">
                    {selectedPairDetail.cell.bid_target.toFixed(2)} ETB
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-text-muted block">Transfer Tax (Friction)</span>
                  <span className="text-xs font-semibold text-accent-crimson">
                    {selectedPairDetail.cell.tax_pct.toFixed(2)}% ({((selectedPairDetail.cell.ask_source * tradeVolume) * (selectedPairDetail.cell.tax_pct / 100)).toFixed(2)} ETB)
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-text-muted block">Wire Fee (Fixed)</span>
                  <span className="text-xs font-semibold text-accent-crimson">
                    {selectedPairDetail.cell.wire_fee.toFixed(2)} ETB
                  </span>
                </div>
              </div>
            </div>
            
            <div className="shrink-0 bg-bg-tertiary p-3 rounded-lg border border-white/5 text-right flex flex-col items-end justify-center min-w-[180px]">
              <span className="text-[10px] text-text-muted uppercase font-bold tracking-wider">
                Projected Yield
              </span>
              <span className={`text-lg font-black ${
                selectedPairDetail.cell.profitable ? "text-accent-emerald" : "text-text-secondary"
              }`}>
                {selectedPairDetail.cell.nys > 0 ? "+" : ""}{selectedPairDetail.cell.nys.toFixed(2)}%
              </span>
              <span className="text-xs font-bold text-white mt-0.5">
                {selectedPairDetail.cell.net_profit_etb > 0 ? "+" : ""}
                {selectedPairDetail.cell.net_profit_etb.toLocaleString(undefined, { maximumFractionDigits: 2 })} ETB
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Sidebar: Optimal Paths */}
      <div className="glass-panel p-6 shadow-2xl flex flex-col min-h-[500px]">
        <h3 className="text-md font-bold text-white tracking-tight flex items-center border-b border-white/5 pb-4 mb-4">
          <Coins className="h-4.5 w-4.5 mr-2 text-accent-emerald" />
          Optimal Arbitrage Paths
        </h3>
        
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {data.optimal_paths.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center text-text-muted p-4">
              <ShieldAlert className="h-8 w-8 mb-2 text-text-muted" />
              <p className="text-xs font-semibold">No Arbitrage Anomalies</p>
              <p className="text-[10px] mt-1">Spreads are currently within frictional limits.</p>
            </div>
          ) : (
            data.optimal_paths.map((path, index) => (
              <div 
                key={index} 
                className="p-4.5 rounded-lg bg-bg-secondary hover:bg-bg-tertiary/70 border-l-4 border-accent-emerald border border-white/5 transition-all shadow-md group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black bg-accent-emerald/10 text-accent-emerald px-1.5 py-0.5 rounded uppercase">
                    Rank #{index + 1}
                  </span>
                  <span className="text-xs font-black text-accent-emerald">
                    +{path.nys.toFixed(2)}% NYS
                  </span>
                </div>
                
                {/* Routing Line */}
                <div className="flex items-center space-x-2 mt-2">
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-white truncate">{path.source_code}</span>
                    <span className="text-[9px] text-text-muted truncate max-w-[80px]">{path.source_name}</span>
                  </div>
                  <ArrowRight className="h-4 w-4 text-text-muted group-hover:translate-x-1 transition-transform shrink-0" />
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-white truncate">{path.target_code}</span>
                    <span className="text-[9px] text-text-muted truncate max-w-[80px]">{path.target_name}</span>
                  </div>
                </div>

                {/* Micro metrics */}
                <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-white/5 text-[10px] text-text-secondary">
                  <div className="flex items-center">
                    <Clock className="h-3 w-3 mr-1 text-text-muted" />
                    <span>{path.clearing_hours}h Settlement</span>
                  </div>
                  <div className="text-right">
                    <span className="block text-text-muted font-semibold">Profit (ETB)</span>
                    <span className="font-bold text-white">
                      +{path.net_profit_etb.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
        
        {/* Footnote */}
        <div className="mt-4 pt-3 border-t border-white/5 flex items-start space-x-1.5 text-[9px] text-text-muted">
          <Info className="h-3.5 w-3.5 shrink-0 text-text-muted mt-0.5" />
          <p>Calculations factor in a {activeCurrency === "ETB_GOLD" ? "gold premium incentive" : "0.5% interbank transfer tax"} and standard wire settlement fees.</p>
        </div>
      </div>
    </div>
  );
};
export default ArbitrageMatrix;
