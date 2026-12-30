"""WebSocket 실시간 스트림 — 종목별 파동 분석 업데이트 수신."""
import asyncio
import json
import logging
from datetime import datetime

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
from sqlalchemy import select

from app.core.database import async_session as AsyncSessionLocal
from app.models.analysis_result import WaveAnalysis
from app.models.ohlcv import OHLCV

logger = logging.getLogger(__name__)

router = APIRouter()


class ConnectionManager:
    """종목별 WebSocket 연결 관리."""

    def __init__(self):
        # ticker -> list of WebSocket connections
        self._connections: dict[str, list[WebSocket]] = {}

    async def connect(self, ticker: str, ws: WebSocket):
        await ws.accept()
        self._connections.setdefault(ticker, []).append(ws)
        logger.info(f"WS connected: {ticker} (total={len(self._connections[ticker])})")

    def disconnect(self, ticker: str, ws: WebSocket):
        if ticker in self._connections:
            self._connections[ticker] = [c for c in self._connections[ticker] if c is not ws]
        logger.info(f"WS disconnected: {ticker}")

    async def broadcast(self, ticker: str, payload: dict):
        dead: list[WebSocket] = []
        for ws in self._connections.get(ticker, []):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(ticker, ws)

    async def broadcast_all(self, payload: dict):
        for ticker in list(self._connections.keys()):
            await self.broadcast(ticker, payload)


manager = ConnectionManager()


async def _build_snapshot(ticker: str) -> dict:
    """DB에서 종목 최신 파동 분석 + 현재가 스냅샷 생성."""
    async with AsyncSessionLocal() as db:
        # 최신 파동 분석
        wave_result = await db.execute(
            select(WaveAnalysis)
            .where(WaveAnalysis.ticker == ticker)
            .order_by(WaveAnalysis.analyzed_at.desc())
            .limit(6)
        )
        waves = wave_result.scalars().all()

        # 최신 일봉 가격
        ohlcv_result = await db.execute(
            select(OHLCV)
            .where(OHLCV.ticker == ticker, OHLCV.timeframe == "D")
            .order_by(OHLCV.time.desc())
            .limit(1)
        )
        latest_bar = ohlcv_result.scalar_one_or_none()

        layers = [
            {
                "timeframe": w.timeframe,
                "direction": w.direction,
                "regime_score": float(w.regime_score) if w.regime_score is not None else None,
                "confidence": float(w.confidence) if w.confidence is not None else None,
            }
            for w in waves
        ]

        return {
            "type": "snapshot",
            "ticker": ticker,
            "timestamp": datetime.utcnow().isoformat(),
            "current_price": float(latest_bar.close) if latest_bar else None,
            "layers": layers,
        }


@router.websocket("/stream/{ticker}")
async def stream_ticker(websocket: WebSocket, ticker: str):
    """
    종목 파동 분석 실시간 스트림.

    연결 즉시 현재 스냅샷을 전송하고, 이후 30초마다 갱신.
    클라이언트는 {"type":"ping"} 으로 생존 신호를 보낼 수 있음.
    """
    await manager.connect(ticker, websocket)
    try:
        # 연결 직후 즉시 스냅샷 전송
        snapshot = await _build_snapshot(ticker)
        await websocket.send_json(snapshot)

        # 30초 주기 갱신 루프 (클라이언트 ping과 병행)
        async def push_loop():
            while True:
                await asyncio.sleep(30)
                try:
                    data = await _build_snapshot(ticker)
                    await websocket.send_json(data)
                except Exception:
                    break

        push_task = asyncio.create_task(push_loop())

        try:
            while True:
                msg = await websocket.receive_text()
                try:
                    parsed = json.loads(msg)
                    if parsed.get("type") == "ping":
                        await websocket.send_json({"type": "pong", "ticker": ticker})
                except json.JSONDecodeError:
                    pass
        finally:
            push_task.cancel()

    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(ticker, websocket)
