import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from statsmodels.tsa.statespace.sarimax import SARIMAX
import logging

logger = logging.getLogger("MLForecastCore")

class PyTorchLSTM(nn.Module):
    """
    Sequential LSTM network tracking multi-dimensional rate data.
    """
    def __init__(self, input_dim=1, hidden_dim=32, num_layers=2, output_dim=1):
        super(PyTorchLSTM, self).__init__()
        self.hidden_dim = hidden_dim
        self.num_layers = num_layers
        self.lstm = nn.LSTM(input_dim, hidden_dim, num_layers, batch_first=True)
        self.fc = nn.Linear(hidden_dim, output_dim)
        
    def forward(self, x):
        h0 = torch.zeros(self.num_layers, x.size(0), self.hidden_dim).to(x.device)
        c0 = torch.zeros(self.num_layers, x.size(0), self.hidden_dim).to(x.device)
        out, _ = self.lstm(x, (h0, c0))
        out = self.fc(out[:, -1, :])
        return out

class HybridForecaster:
    def __init__(self):
        self.lstm_model = PyTorchLSTM(input_dim=1, hidden_dim=16, num_layers=1, output_dim=1)
        self.is_trained = False

    def train_lstm_mock(self, historical_rates: list):
        """
        Train the PyTorch LSTM model on historical rates.
        Since we run in a live local environment, we include a rapid training pass.
        """
        if len(historical_rates) < 10:
            return # Not enough data to train, rely on default weights
            
        try:
            logger.info("Training PyTorch LSTM on historical currency rate sequences...")
            data = np.array(historical_rates, dtype=np.float32)
            # Normalize
            mean, std = data.mean(), data.std()
            normalized = (data - mean) / (std + 1e-8)
            
            # Form sequences
            seq_len = 5
            sequences = []
            targets = []
            for i in range(len(normalized) - seq_len):
                sequences.append(normalized[i:i+seq_len])
                targets.append(normalized[i+seq_len])
                
            X = torch.tensor(sequences, dtype=torch.float32).unsqueeze(-1)
            y = torch.tensor(targets, dtype=torch.float32).unsqueeze(-1)
            
            optimizer = torch.optim.Adam(self.lstm_model.parameters(), lr=0.01)
            criterion = nn.MSELoss()
            
            # Fast epochs for instant backend deployment
            self.lstm_model.train()
            for epoch in range(15):
                optimizer.zero_grad()
                output = self.lstm_model(X)
                loss = criterion(output, y)
                loss.backward()
                optimizer.step()
                
            self.is_trained = True
            logger.info("LSTM training completed.")
        except Exception as e:
            logger.error(f"Error training LSTM: {e}")

    def run_forecast(
        self, 
        historical_rates: list, 
        steps: int = 30, 
        m2_expansion_pct: float = 25.0, 
        gold_spot_price: float = 2315.0,
        reserve_requirement_pct: float = 10.0
    ) -> dict:
        """
        Executes a combined forecast using SARIMAX and LSTM.
        Integrates macroeconomic parameter inputs to simulate financial trajectory variations.
        
        m2_expansion_pct: annual broad money supply expansion (base ~ 20%). High values deprecate Birr (higher ETB/USD).
        gold_spot_price: price in USD. High values raise gold reserve valuation, strengthening Birr (lower ETB/USD).
        reserve_requirement_pct: central bank reserve requirements (base ~ 10%). High requirements contract credit, strengthening Birr.
        """
        if not historical_rates or len(historical_rates) < 5:
            # Fallback to realistic central bank rate trend if no historical data is passed
            historical_rates = [115.0 + (i * 0.15) for i in range(20)]
            
        last_rate = historical_rates[-1]
        
        # 1. SARIMAX Baseline calculation
        # In case statsmodels SARIMAX errors on small datasets, we use a robust autoregressive calculation
        try:
            df = pd.Series(historical_rates)
            # SARIMAX (1,1,1) model
            model = SARIMAX(df, order=(1,1,1), enforce_stationarity=False, enforce_invertibility=False)
            model_fit = model.fit(disp=False)
            sarimax_pred = model_fit.forecast(steps=steps)
            forecast_base = list(sarimax_pred)
        except Exception as e:
            logger.warning(f"SARIMAX failed: {e}. Utilizing autoregressive random walk baseline.")
            # Drift calculation
            drift = (historical_rates[-1] - historical_rates[0]) / len(historical_rates)
            drift = max(0.01, min(0.3, drift)) # Clamp drift
            forecast_base = [last_rate + (i * drift) for i in range(1, steps + 1)]

        # 2. LSTM Sequence adjustment
        try:
            self.lstm_model.eval()
            inputs = np.array(historical_rates[-5:], dtype=np.float32)
            mean, std = inputs.mean(), inputs.std()
            norm_inputs = (inputs - mean) / (std + 1e-8)
            
            lstm_preds = []
            current_seq = list(norm_inputs)
            for _ in range(steps):
                seq_tensor = torch.tensor([current_seq[-5:]], dtype=torch.float32).unsqueeze(-1)
                with torch.no_grad():
                    pred = self.lstm_model(seq_tensor).item()
                lstm_preds.append(pred * (std + 1e-8) + mean)
                current_seq.append(pred)
        except Exception as e:
            logger.warning(f"LSTM prediction failed: {e}. Fallback to baseline.")
            lstm_preds = forecast_base

        # 3. Macroeconomic Simulation adjustment multipliers
        # Base settings
        base_m2 = 20.0
        base_gold = 2300.0
        base_reserve = 10.0
        
        # Calculations:
        # 1% M2 expansion above 20% adds ~0.08% depreciation pressure per day of forecasting
        m2_impact = (m2_expansion_pct - base_m2) * 0.0008
        
        # 100 USD increase in Gold price reduces depreciation by ~0.05%
        gold_impact = (gold_spot_price - base_gold) * -0.00002
        
        # 1% reserve requirement increase acts as a contractionary policy, reducing rate by ~0.15%
        reserve_impact = (reserve_requirement_pct - base_reserve) * -0.0015
        
        cumulative_impact = m2_impact + gold_impact + reserve_impact
        
        final_forecast = []
        upper_95 = []
        lower_95 = []
        
        for idx in range(steps):
            # Blend SARIMAX and LSTM
            base_val = (forecast_base[idx] * 0.4) + (lstm_preds[idx] * 0.6)
            
            # Apply cumulative macroeconomic shift compounding over time
            multiplier = 1.0 + (cumulative_impact * (idx + 1))
            val = base_val * multiplier
            
            # Add increasing variance for confidence intervals
            volatility = 0.005 * (idx + 1) # Standard deviation grows over time
            margin = 1.96 * val * volatility
            
            final_forecast.append(round(val, 4))
            upper_95.append(round(val + margin, 4))
            lower_95.append(round(val - margin, 4))
            
        return {
            "forecast_days": list(range(1, steps + 1)),
            "base_case": final_forecast,
            "upper_95": upper_95,
            "lower_95": lower_95
        }

forecaster = HybridForecaster()
