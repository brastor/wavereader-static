"""Scenario service - World Model simulation (Phase 3)."""


def generate_scenarios(ticker: str, current_price: float, regime_score: float):
    """Placeholder for World Model scenario generation."""
    return {
        "ticker": ticker,
        "scenarios": [
            {"type": "optimistic", "probability": 0.25, "description": "Coming in Phase 3"},
            {"type": "base", "probability": 0.50, "description": "Coming in Phase 3"},
            {"type": "pessimistic", "probability": 0.25, "description": "Coming in Phase 3"},
        ],
    }
