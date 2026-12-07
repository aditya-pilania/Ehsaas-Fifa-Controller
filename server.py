"""PitchGlass PC Companion Server: HTTP static host + Multi-Device WebSocket Xbox 360 bridge."""

from __future__ import annotations

import argparse
import asyncio
import functools
import http.server
import json
import socket
import socketserver
import subprocess
import threading
import time
from pathlib import Path
from typing import Dict, Optional

import websockets
from websockets.server import WebSocketServerProtocol

from gamepad_engine import FifaGamepadEngine

WEB_DIR = Path(__file__).resolve().parent / "web"
MAX_PLAYERS = 4

# Supported FIFA / EA FC process names (FIFA 2020 through latest EA FC)
FIFA_PROCESSES = {
    "fifa20.exe": "FIFA 20",
    "fifa20_trial.exe": "FIFA 20",
    "fifa21.exe": "FIFA 21",
    "fifa22.exe": "FIFA 22",
    "fifa23.exe": "FIFA 23",
    "fc24.exe": "EA FC 24",
    "fc25.exe": "EA FC 25",
    "fc26.exe": "EA FC 26",
}


def get_lan_ip() -> str:
    """Best-effort LAN IP discovery for phone pairing."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"


def detect_running_fifa_title() -> Optional[str]:
    """Detect if any FIFA 2020 - EA FC 26+ executable is currently running on Windows."""
    try:
        out = subprocess.check_output(
            ["tasklist", "/FO", "CSV", "/NH"],
            stderr=subprocess.DEVNULL,
            text=True,
            timeout=2.0,
        )
        lower_out = out.lower()
        for exe, title in FIFA_PROCESSES.items():
            if f'"{exe}"' in lower_out:
                return title
    except Exception:
        pass
    return None


class QuietHTTPHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        pass


class ThreadedTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def start_http_server(port: int) -> ThreadedTCPServer:
    handler = functools.partial(QuietHTTPHandler, directory=str(WEB_DIR))
    httpd = ThreadedTCPServer(("0.0.0.0", port), handler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd


class PitchGlassServer:
    def __init__(self, http_port: int = 8080, ws_port: int = 8765) -> None:
        self.http_port = http_port
        self.ws_port = ws_port
        self.slots: Dict[int, Optional[FifaGamepadEngine]] = {i: None for i in range(1, MAX_PLAYERS + 1)}
        self.clients: Dict[WebSocketServerProtocol, int] = {}
        self.pc_name = socket.gethostname()
        self.detected_title: Optional[str] = None
        self._last_hz_ts: float = time.time()
        self._slot_last_inputs: Dict[int, int] = {i: 0 for i in range(1, MAX_PLAYERS + 1)}
        self._slot_hz: Dict[int, int] = {i: 0 for i in range(1, MAX_PLAYERS + 1)}

    def _allocate_slot(self) -> Optional[int]:
        for slot in range(1, MAX_PLAYERS + 1):
            if self.slots[slot] is None:
                self.slots[slot] = FifaGamepadEngine()
                self._slot_last_inputs[slot] = 0
                self._slot_hz[slot] = 0
                return slot
        return None

    def _release_slot(self, slot: int) -> None:
        engine = self.slots.get(slot)
        if engine is not None:
            engine.reset_all()
            self.slots[slot] = None

    async def handle_client(self, websocket: WebSocketServerProtocol) -> None:
        slot = self._allocate_slot()
        client_addr = websocket.remote_address[0] if websocket.remote_address else "unknown"
        if slot is None:
            await websocket.send(json.dumps({"type": "error", "message": "Max 4 players connected"}))
            await websocket.close()
            return

        self.clients[websocket] = slot
        engine = self.slots[slot]
        assert engine is not None
        print(f"[+] Player {slot} connected: {client_addr}")
        try:
            await websocket.send(json.dumps(self._build_telemetry_payload(slot)))
            async for raw in websocket:
                try:
                    msg = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                await self._dispatch(websocket, engine, msg)
        except websockets.ConnectionClosed:
            pass
        finally:
            self.clients.pop(websocket, None)
            self._release_slot(slot)
            print(f"[-] Player {slot} disconnected: {client_addr}")

    async def _dispatch(self, websocket: WebSocketServerProtocol, engine: FifaGamepadEngine, msg: dict) -> None:
        mtype = msg.get("type")
        if mtype == "ping":
            await websocket.send(json.dumps({"type": "pong", "ts": msg.get("ts")}))
        elif mtype == "stick":
            engine.set_left_stick(msg.get("x", 0.0), msg.get("y", 0.0))
        elif mtype == "button":
            engine.set_button(str(msg.get("name", "")), bool(msg.get("pressed", False)))
        elif mtype == "macro":
            direction = msg.get("direction")
            dir_tuple = (float(direction[0]), float(direction[1])) if isinstance(direction, list) and len(direction) == 2 else None
            engine.trigger_macro(
                str(msg.get("action", "")),
                skill_name=msg.get("skill"),
                direction=dir_tuple,
            )
        elif mtype == "gk_rush":
            engine.set_gk_rush(bool(msg.get("locked", False)))
        elif mtype == "config":
            if "auto_rotate_skills" in msg:
                engine.auto_rotate_skills = bool(msg["auto_rotate_skills"])
            if "deadzone" in msg:
                engine.deadzone = max(0.0, min(0.4, float(msg["deadzone"])))
        elif mtype == "reset":
            engine.reset_all()

    def _build_telemetry_payload(self, slot: int) -> dict:
        engine = self.slots.get(slot)
        return {
            "type": "telemetry",
            "pc_name": self.pc_name,
            "player_slot": slot,
            "game_title": self.detected_title or "Any FIFA / EA FC (2020+)",
            "game_running": self.detected_title is not None,
            "polling_hz": self._slot_hz.get(slot, 0),
            "virtual_driver": engine.is_virtual_driver if engine else False,
            "last_action": engine.last_action if engine else "READY",
        }

    async def telemetry_loop(self) -> None:
        tick = 0
        while True:
            await asyncio.sleep(0.5)
            now = time.time()
            dt = max(0.001, now - self._last_hz_ts)
            for slot, engine in self.slots.items():
                if engine is not None:
                    delta = engine.input_count - self._slot_last_inputs[slot]
                    self._slot_hz[slot] = int(round(delta / dt))
                    self._slot_last_inputs[slot] = engine.input_count
            self._last_hz_ts = now

            if tick % 8 == 0:
                loop = asyncio.get_running_loop()
                self.detected_title = await loop.run_in_executor(None, detect_running_fifa_title)
            tick += 1

            if self.clients:
                await asyncio.gather(
                    *(c.send(json.dumps(self._build_telemetry_payload(s))) for c, s in list(self.clients.items())),
                    return_exceptions=True,
                )

    async def run(self) -> None:
        httpd = start_http_server(self.http_port)
        lan_ip = get_lan_ip()
        probe = FifaGamepadEngine()
        driver_status = "ViGEmBus Xbox 360 Active (1-4 Players)" if probe.is_virtual_driver else "Mock Mode (Install ViGEmBus for live input)"
        probe.reset_all()
        print("=" * 60)
        print("  Ehsaas FIFA Controller — Wireless Xbox 360 Bridge")
        print("=" * 60)
        print(f"  PC Hostname  : {self.pc_name}")
        print(f"  Driver       : {driver_status}")
        print(f"  Open on Phone: http://{lan_ip}:{self.http_port}")
        print(f"  WebSocket    : ws://{lan_ip}:{self.ws_port}")
        print("=" * 60)

        telemetry_task = asyncio.create_task(self.telemetry_loop())
        try:
            async with websockets.serve(self.handle_client, "0.0.0.0", self.ws_port):
                await asyncio.Future()
        finally:
            telemetry_task.cancel()
            httpd.shutdown()
            for slot in list(self.slots.keys()):
                self._release_slot(slot)


def main() -> None:
    parser = argparse.ArgumentParser(description="Ehsaas FIFA Controller Server")
    parser.add_argument("--http-port", type=int, default=8080, help="HTTP port for mobile UI")
    parser.add_argument("--ws-port", type=int, default=8765, help="WebSocket port for controller telemetry")
    args = parser.parse_args()

    server = PitchGlassServer(http_port=args.http_port, ws_port=args.ws_port)
    try:
        asyncio.run(server.run())
    except KeyboardInterrupt:
        print("\nShutting down Ehsaas FIFA Controller server.")


if __name__ == "__main__":
    main()
