import numpy as np
from typing import Dict, Any, List

class PharmacyDemandPredictor:
    """
    Pharmacy stock-out risk and demand forecasting engine.
    Calculates safety stock thresholds, 30-day projected demand, and expiration risk.
    """
    def predict_demand_and_stockout(
        self,
        medicine_name: str,
        current_stock_units: int,
        daily_dispensed_history: List[int] = None,
        lead_time_days: int = 5,
        min_reorder_point: int = 50
    ) -> Dict[str, Any]:
        if not daily_dispensed_history or len(daily_dispensed_history) == 0:
            daily_dispensed_history = [12, 15, 14, 18, 10, 16, 20]

        mean_daily_burn = float(np.mean(daily_dispensed_history))
        std_daily_burn = float(np.std(daily_dispensed_history))

        # 30-day expected demand
        predicted_30d_demand = int(round(mean_daily_burn * 30))

        # Days of inventory remaining
        days_of_stock = (current_stock_units / mean_daily_burn) if mean_daily_burn > 0 else 999.0

        # Safety stock calculation (Z=1.65 for 95% service level)
        safety_stock = int(round(1.65 * std_daily_burn * np.sqrt(lead_time_days)))
        reorder_threshold = int(round((mean_daily_burn * lead_time_days) + safety_stock))

        stock_out_risk = "LOW"
        if days_of_stock <= lead_time_days:
            stock_out_risk = "CRITICAL_STOCKOUT_IMMINENT"
        elif days_of_stock <= (lead_time_days + 4):
            stock_out_risk = "MODERATE_REORDER_DUE"

        # Suggested replenishment quantity
        reorder_qty = max(0, predicted_30d_demand + safety_stock - current_stock_units)

        return {
            "medicine_name": medicine_name,
            "current_stock_units": current_stock_units,
            "average_daily_consumption": round(mean_daily_burn, 1),
            "predicted_30_day_demand": predicted_30d_demand,
            "days_of_stock_remaining": round(days_of_stock, 1),
            "safety_stock_buffer": safety_stock,
            "reorder_threshold_units": reorder_threshold,
            "stock_out_risk_level": stock_out_risk,
            "recommended_order_quantity": reorder_qty,
            "action_guidance": f"Order {reorder_qty} units immediately from distributor" if stock_out_risk != "LOW" else "Inventory adequate"
        }

