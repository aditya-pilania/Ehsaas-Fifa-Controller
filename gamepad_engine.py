"""Xbox 360 virtual gamepad and FIFA/EA FC macro engine using ViGEmBus (vgamepad)."""

from __future__ import annotations

import asyncio
import math
import time
from typing import Dict, List, Optional, Tuple

try:
    import vgamepad as vg
    VGAMEPAD_AVAILABLE = True
except Exception:
    vg = None
    VGAMEPAD_AVAILABLE = False


class MockGamepad:
    """Fallback virtual gamepad when ViGEmBus is not available (for testing)."""

    def __init__(self) -> None:
        self.buttons: set[int] = set()
        self.left_stick: Tuple[float, float] = (0.0, 0.0)
        self.right_stick: Tuple[float, float] = (0.0, 0.0)
        self.left_trigger: float = 0.0
        self.right_trigger: float = 0.0
        self.updates: int = 0

    def press_button(self, button: int) -> None:
        self.buttons.add(button)

    def release_button(self, button: int) -> None:
        self.buttons.discard(button)

    def left_joystick_float(self, x_value_float: float, y_value_float: float) -> None:
        self.left_stick = (x_value_float, y_value_float)

    def right_joystick_float(self, x_value_float: float, y_value_float: float) -> None:
        self.right_stick = (x_value_float, y_value_float)

    def left_trigger_float(self, value_float: float) -> None:
        self.left_trigger = value_float

    def right_trigger_float(self, value_float: float) -> None:
        self.right_trigger = value_float

    def reset(self) -> None:
        self.buttons.clear()
        self.left_stick = (0.0, 0.0)
        self.right_stick = (0.0, 0.0)
        self.left_trigger = 0.0
        self.right_trigger = 0.0

    def update(self) -> None:
        self.updates += 1


if VGAMEPAD_AVAILABLE:
    XUSB = vg.XUSB_BUTTON
else:
    class XUSB:
        XUSB_GAMEPAD_DPAD_UP = 0x0001
        XUSB_GAMEPAD_DPAD_DOWN = 0x0002
        XUSB_GAMEPAD_DPAD_LEFT = 0x0004
        XUSB_GAMEPAD_DPAD_RIGHT = 0x0008
        XUSB_GAMEPAD_START = 0x0010
        XUSB_GAMEPAD_BACK = 0x0020
        XUSB_GAMEPAD_LEFT_THUMB = 0x0040
        XUSB_GAMEPAD_RIGHT_THUMB = 0x0080
        XUSB_GAMEPAD_LEFT_SHOULDER = 0x0100
        XUSB_GAMEPAD_RIGHT_SHOULDER = 0x0200
        XUSB_GAMEPAD_A = 0x1000
        XUSB_GAMEPAD_B = 0x2000
        XUSB_GAMEPAD_X = 0x4000
        XUSB_GAMEPAD_Y = 0x8000


BUTTON_MAP: Dict[str, int] = {
    "A": XUSB.XUSB_GAMEPAD_A,
    "B": XUSB.XUSB_GAMEPAD_B,
    "X": XUSB.XUSB_GAMEPAD_X,
    "Y": XUSB.XUSB_GAMEPAD_Y,
    "LB": XUSB.XUSB_GAMEPAD_LEFT_SHOULDER,
    "RB": XUSB.XUSB_GAMEPAD_RIGHT_SHOULDER,
    "START": XUSB.XUSB_GAMEPAD_START,
    "MENU": XUSB.XUSB_GAMEPAD_START,
    "BACK": XUSB.XUSB_GAMEPAD_BACK,
    "LS": XUSB.XUSB_GAMEPAD_LEFT_THUMB,
    "RS": XUSB.XUSB_GAMEPAD_RIGHT_THUMB,
    "DPAD_UP": XUSB.XUSB_GAMEPAD_DPAD_UP,
    "DPAD_DOWN": XUSB.XUSB_GAMEPAD_DPAD_DOWN,
    "DPAD_LEFT": XUSB.XUSB_GAMEPAD_DPAD_LEFT,
    "DPAD_RIGHT": XUSB.XUSB_GAMEPAD_DPAD_RIGHT,
}


def _clamp(val: float, lo: float = -1.0, hi: float = 1.0) -> float:
    return max(lo, min(hi, val))


def _rotate_vec(x: float, y: float, angle_rad: float) -> Tuple[float, float]:
    """Rotate a 2D vector (x, y) by angle_rad."""
    cos_a = math.cos(angle_rad)
    sin_a = math.sin(angle_rad)
    return (
        _clamp(x * cos_a - y * sin_a),
        _clamp(x * sin_a + y * cos_a),
    )


class FifaGamepadEngine:
    """Manages an Xbox 360 virtual controller and non-blocking FIFA/EA FC macros."""

    def __init__(self, deadzone: float = 0.08, auto_rotate_skills: bool = True) -> None:
        self.deadzone = deadzone
        self.auto_rotate_skills = auto_rotate_skills
        self.is_virtual_driver = False

        if VGAMEPAD_AVAILABLE:
            try:
                self.pad = vg.VX360Gamepad()
                self.is_virtual_driver = True
            except Exception:
                self.pad = MockGamepad()
        else:
            self.pad = MockGamepad()

        self.ls_x: float = 0.0
        self.ls_y: float = 0.0
        self.last_facing_angle: float = 0.0  # radians, 0 = right, pi/2 = up
        self.gk_rush_locked: bool = False
        self.active_macros: set[asyncio.Task] = set()
        self.input_count: int = 0
        self.last_action: str = "READY"
        self.last_action_ts: float = time.time()

    def set_left_stick(self, x: float, y: float) -> None:
        x = _clamp(float(x))
        y = _clamp(float(y))
        mag = math.hypot(x, y)
        if mag < self.deadzone:
            x, y = 0.0, 0.0
        else:
            # Rescale outside deadzone for smooth precision
            scaled = (mag - self.deadzone) / (1.0 - self.deadzone)
            scaled = min(1.0, scaled)
            x = (x / mag) * scaled
            y = (y / mag) * scaled
            self.last_facing_angle = math.atan2(y, x)

        self.ls_x = x
        self.ls_y = y
        self.pad.left_joystick_float(x_value_float=x, y_value_float=y)
        self.pad.update()
        self.input_count += 1

    def set_right_stick(self, x: float, y: float) -> None:
        x = _clamp(float(x))
        y = _clamp(float(y))
        self.pad.right_joystick_float(x_value_float=x, y_value_float=y)
        self.pad.update()
        self.input_count += 1

    def set_button(self, name: str, pressed: bool) -> None:
        key = name.upper()
        if key == "LT":
            self.pad.left_trigger_float(1.0 if pressed else 0.0)
            self.pad.update()
            self.input_count += 1
            return
        if key == "RT":
            self.pad.right_trigger_float(1.0 if pressed else 0.0)
            self.pad.update()
            self.input_count += 1
            return

        btn = BUTTON_MAP.get(key)
        if btn is None:
            return
        if pressed:
            self.pad.press_button(btn)
        else:
            self.pad.release_button(btn)
        self.pad.update()
        self.input_count += 1

    def set_gk_rush(self, locked: bool) -> None:
        self.gk_rush_locked = locked
        self.set_button("Y", locked)
        self.last_action = "GK RUSH LOCKED (Y)" if locked else "GK RUSH UNLOCKED"
        self.last_action_ts = time.time()

    def reset_all(self) -> None:
        for task in list(self.active_macros):
            task.cancel()
        self.active_macros.clear()
        self.gk_rush_locked = False
        self.ls_x = 0.0
        self.ls_y = 0.0
        self.pad.reset()
        self.pad.update()
        self.last_action = "RESET"

    def _facing_offset(self) -> float:
        """Angle offset to rotate screen-up (0, 1) to player's facing direction."""
        if not self.auto_rotate_skills:
            return 0.0
        # Base skill definitions assume player is facing UP (+Y, pi/2).
        return self.last_facing_angle - (math.pi / 2.0)

    def trigger_macro(self, action_id: str, skill_name: Optional[str] = None, direction: Optional[Tuple[float, float]] = None) -> None:
        """Spawn a non-blocking asyncio task to execute a FIFA button combo or RS skill."""
        task = asyncio.create_task(self._run_macro(action_id, skill_name, direction))
        self.active_macros.add(task)
        task.add_done_callback(self.active_macros.discard)

    async def _tap_combo(self, buttons: List[str], hold_ms: int = 130) -> None:
        for b in buttons:
            self.set_button(b, True)
        await asyncio.sleep(hold_ms / 1000.0)
        for b in reversed(buttons):
            self.set_button(b, False)

    async def _rs_flick(self, points: List[Tuple[float, float, int]], rotate: bool = True) -> None:
        angle = self._facing_offset() if rotate else 0.0
        try:
            for x, y, dur_ms in points:
                rx, ry = _rotate_vec(x, y, angle) if rotate else (x, y)
                self.set_right_stick(rx, ry)
                await asyncio.sleep(dur_ms / 1000.0)
        finally:
            self.set_right_stick(0.0, 0.0)

    async def _run_macro(
        self,
        action_id: str,
        skill_name: Optional[str] = None,
        direction: Optional[Tuple[float, float]] = None,
    ) -> None:
        self.last_action = action_id.upper()
        self.last_action_ts = time.time()

        # --- Attack: Shoot ---
        if action_id == "shoot_tap":
            await self._tap_combo(["B"], 160)
        elif action_id == "shoot_chip":
            await self._tap_combo(["LB", "B"], 160)
        elif action_id == "shoot_finesse":
            await self._tap_combo(["RB", "B"], 165)
        elif action_id == "shoot_power":
            await self._tap_combo(["LB", "RB", "B"], 180)
        elif action_id == "shoot_fake":
            await self._tap_combo(["B"], 65)
            await asyncio.sleep(0.035)
            await self._tap_combo(["A"], 75)

        # --- Attack: Pass ---
        elif action_id == "pass_ground":
            await self._tap_combo(["A"], 120)
        elif action_id == "pass_lofted":
            await self._tap_combo(["A"], 70)
            await asyncio.sleep(0.055)
            await self._tap_combo(["A"], 70)
        elif action_id == "pass_lob":
            await self._tap_combo(["X"], 165)
        elif action_id == "pass_driven":
            await self._tap_combo(["RB", "A"], 140)
        elif action_id == "pass_flair":
            await self._tap_combo(["LT", "A"], 130)
        elif action_id == "pass_give_go":
            await self._tap_combo(["LB", "A"], 130)

        # --- Attack: Through ---
        elif action_id == "through_std":
            await self._tap_combo(["Y"], 130)
        elif action_id == "through_lob":
            await self._tap_combo(["LB", "Y"], 145)
        elif action_id == "through_run":
            await self._tap_combo(["LB"], 110)
        elif action_id == "through_flair":
            await self._tap_combo(["LT", "Y"], 135)
        elif action_id == "through_threaded":
            await self._tap_combo(["RB", "Y"], 140)
        elif action_id == "through_driven":
            await self._tap_combo(["LB", "RB", "Y"], 145)

        # --- Defend ---
        elif action_id == "tackle_stand":
            await self._tap_combo(["B"], 140)
        elif action_id == "tackle_slide":
            await self._tap_combo(["X"], 170)
        elif action_id == "tackle_hard":
            await self._tap_combo(["RB", "B"], 150)
        elif action_id == "defend_switch":
            await self._tap_combo(["LB"], 100)
        elif action_id == "defend_stick_switch":
            dx, dy = direction if direction else (0.0, 1.0)
            await self._rs_flick([(dx, dy, 110)], rotate=False)
        elif action_id == "defend_2nd_press":
            await self._tap_combo(["RB"], 260)
        elif action_id == "defend_jockey":
            await self._tap_combo(["LT"], 220)

        # --- Quick Tactics (D-Pad) ---
        elif action_id == "tactic_team_press":
            await self._tap_combo(["DPAD_DOWN"], 80)
            await asyncio.sleep(0.05)
            await self._tap_combo(["DPAD_LEFT"], 90)
        elif action_id == "tactic_offside_trap":
            await self._tap_combo(["DPAD_DOWN"], 80)
            await asyncio.sleep(0.05)
            await self._tap_combo(["DPAD_UP"], 90)
        elif action_id == "tactic_get_in_box":
            await self._tap_combo(["DPAD_UP"], 80)
            await asyncio.sleep(0.05)
            await self._tap_combo(["DPAD_DOWN"], 90)

        # --- Menu ---
        elif action_id == "menu_pause":
            await self._tap_combo(["START"], 110)

        # --- 5-Skill Right Stick Moves ---
        elif action_id == "skill_move":
            await self._execute_skill_move(skill_name or "Stepover")

    async def _execute_skill_move(self, skill_name: str) -> None:
        s = skill_name.strip().lower()
        self.last_action = f"SKILL: {skill_name.upper()}"

        if s == "stepover":
            await self._rs_flick([(0.0, 1.0, 65), (0.7, 0.7, 65), (1.0, 0.0, 65)])
        elif s in ("ball roll", "ball roll left"):
            await self._rs_flick([(-1.0, 0.0, 260)])
        elif s == "ball roll right":
            await self._rs_flick([(1.0, 0.0, 260)])
        elif s == "elastico":
            await self._rs_flick([(1.0, 0.0, 55), (0.7, -0.7, 55), (0.0, -1.0, 55), (-0.7, -0.7, 55), (-1.0, 0.0, 55)])
        elif s == "heel-to-heel":
            await self._rs_flick([(0.0, 1.0, 70), (0.0, -1.0, 75)])
        elif s == "roulette":
            await self._rs_flick([(0.0, -1.0, 55), (-1.0, 0.0, 55), (0.0, 1.0, 55), (1.0, 0.0, 55)])
        elif s in ("la croqueta", "la croqueta l"):
            self.set_button("LB", True)
            try:
                await self._rs_flick([(-1.0, 0.0, 220)])
            finally:
                self.set_button("LB", False)
        elif s == "la croqueta r":
            self.set_button("LB", True)
            try:
                await self._rs_flick([(1.0, 0.0, 220)])
            finally:
                self.set_button("LB", False)
        elif s == "rainbow flick":
            await self._rs_flick([(0.0, -1.0, 70), (0.0, 0.0, 40), (0.0, 1.0, 70), (0.0, 0.0, 40), (0.0, 1.0, 70)])
        elif s == "berba spin":
            await self._rs_flick([(0.0, 1.0, 70), (0.0, 0.0, 35), (1.0, 0.0, 75)])
        elif s == "sombrero":
            await self._rs_flick([(0.0, 1.0, 65), (0.0, 0.0, 35), (0.0, 1.0, 65), (0.0, 0.0, 35), (0.0, -1.0, 70)])
        elif s == "mcgeady left":
            await self._rs_flick([(0.0, 1.0, 65), (0.0, 0.0, 35), (-1.0, 0.0, 75)])
        elif s == "mcgeady right":
            await self._rs_flick([(0.0, 1.0, 65), (0.0, 0.0, 35), (1.0, 0.0, 75)])
        elif s == "drag back":
            self.set_button("RB", True)
            await asyncio.sleep(0.22)
            self.set_button("RB", False)
        elif s == "stepback":
            await self._rs_flick([(0.0, -1.0, 120)])
        elif s == "fake stop":
            await self._tap_combo(["B"], 65)
            await asyncio.sleep(0.03)
            await self._tap_combo(["A"], 75)
        else:
            await self._rs_flick([(0.0, 1.0, 70), (1.0, 0.0, 70)])
