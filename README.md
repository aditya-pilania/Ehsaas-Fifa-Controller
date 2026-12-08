<p align="center">
  <img src="assets/logo.png" alt="Ehsaas FIFA Controller Logo" width="220">
</p>

<h1 align="center">Ehsaas FIFA Controller</h1>

<p align="center">
  <strong>A mobile app-based wireless Xbox 360 controller for FIFA &amp; EA FC (FIFA 20 – EA FC 26+), built to make skill moves and advanced combos effortless on your phone.</strong>
</p>

<p align="center">
  <img src="assets/screenshot.jpg" alt="Ehsaas FIFA Controller In-Match Screen" width="760">
</p>

---

## Why Ehsaas FIFA Controller?

Performing Right-Stick (`RS`) skill moves, Finesse/Power/Chip shots, and quick tactical switches on a traditional controller or keyboard can be tricky. **Ehsaas FIFA Controller** turns any Android/iOS phone into a **Liquid Glass** wireless **Xbox 360 (XInput)** gamepad over Wi-Fi, giving you **FC Mobile–style tap & 4-way swipe gestures** that automatically trigger full PC Xbox 360 combos and Right-Stick skill moves.

---

## What Every Button Does

### Left Side & Shoulder Triggers
| Control | Action |
| :--- | :--- |
| **Left Analog Stick** | 360° player movement (`LS`) with customizable deadzone |
| **LB · Run** | Hold to call teammate run / Switch player in Defense (`LB`) |
| **LT · Jockey** | Hold to shield ball / Jockey in Defense (`LT`) |
| **RB · Finesse** | Hold for Finesse modifier / 2nd Defender (`RB`) |
| **RT · Pace** | Hold for Sprint / Pace control (`RT`) |

### Right Side — 4-Button Gesture Arc

| Pad | Attack Mode (Tap / Swipe) | Auto-Defend Mode (Tap / Swipe) |
| :--- | :--- | :--- |
| **SHOOT / TACKLE** | **Tap**: Shoot (`B`)<br>**↑**: Chip Shot (`LB+B`)<br>**↓**: Finesse Shot (`RB+B`)<br>**←**: Fake Shot (`B→A`)<br>**→**: Power Shot (`LB+RB+B`) | **Tap**: Stand Tackle (`B`)<br>**↓**: Slide Tackle (`X`)<br>**Other Swipe**: Hard Tackle (`RB+B`) |
| **PASS / SWITCH** | **Tap**: Ground Pass (`A`)<br>**2×Tap**: Lofted Pass (`2×A`)<br>**↑**: Lob / Cross (`X`)<br>**↓**: Driven Pass (`RB+A`)<br>**←**: Flair Pass (`LT+A`)<br>**→**: Give & Go (`LB+A`) | **Tap**: Switch Player (`LB`)<br>**Swipe**: Directional Right-Stick Switch (`RS`) |
| **THROUGH / 2ND DEF** | **Tap**: Through Ball (`Y`)<br>**↑**: Lobbed Through (`LB+Y`)<br>**↓**: Trigger Run (`LB`)<br>**←**: Flair Through (`LT+Y`)<br>**→**: Threaded Through (`RB+Y`) | **Tap**: 2nd Defender Press (`RB`)<br>**↓ Swipe**: Lock **GK Rush (`Y`)** *(tap again to unlock)* |
| **SPRINT SKILL / SPRINT** | **Hold**: Sprint (`RT`)<br>**Tap / ↑ / ↓ / ← / →**: Executes your **5-Skill Right Stick (`RS`)** moves *(Stepover, Elastico, Heel-to-Heel, Ball Roll L/R — customizable in Studio!)* | **Hold**: Sprint & Contain (`RT`)<br>**Tap**: Jockey (`LT`) |

### Center & Top HUD
- **Quick Tactics**: One-tap `Team Press`, `Offside Trap`, and `Get in Box` (`D-Pad` combos).
- **Auto · ATK / DEF**: Automatically switches between Attacking and Defending controls based on your play, or tap the pill to flip manually.
- **Controller Studio (`tune` icon)**: Full-screen WYSIWYG editor to drag any button anywhere on your screen (even into notch edges), resize (`40%–150%`), adjust opacity, nudge pixel-by-pixel with travel arrows, hide/unhide buttons, and customize your 5-Skill Right-Stick moves.

---

## How to Connect to Your PC

### Option A: Plug & Play (No Python Required)
1. Install the **ViGEmBus Driver** on Windows (required for virtual Xbox 360 controllers).
2. Download **`Ehsaas-FIFA-Controller.exe`** from the **Releases** or **Actions** tab.
3. Double-click **`Ehsaas-FIFA-Controller.exe`** and note the IP address printed in the console:
   ```
   Open on Phone: http://192.168.1.10:8080
   ```

### Option B: Run from Source (Python)
1. Install **Python 3.11+** and the **ViGEmBus Driver**.
2. Install dependencies:
   ```powershell
   pip install vgamepad websockets
   ```
3. Double-click **`start_controller.bat`** (or run `python server.py`).

### 2. Connect via Phone Browser (Zero Install)
1. Connect your phone to the **same Wi-Fi** as your PC.
2. Open `http://<PC_IP>:8080` in Chrome / Safari and rotate to **landscape**.
3. Tap the **Fullscreen** icon in the top-right for edge-to-edge play.

### 3. Connect via Android APK
1. Download the latest **`Ehsaas-FIFA-Controller-APK`** from the **Actions** tab of this repository and install the APK on your Android phone.
2. On first launch, enter your PC's LAN IP (e.g. `192.168.1.10`) in the pairing prompt. Later, tap the top-left connection pill to change it.
3. Keep the phone and PC on the same Wi-Fi network. The app locks to landscape and hides Android system bars while the controller is open.

### Verify the virtual controller

The phone sends touch input to the PC companion; it does not register itself as a browser Gamepad API device. To check detection, keep the companion running and paired, then open a gamepad tester **on the PC**. The PC must have ViGEmBus installed, and the companion console must report `ViGEmBus Xbox 360 Active`. If the phone HUD shows `NO PAD`, Windows did not create the virtual Xbox controller: reinstall ViGEmBus, restart Windows, and start the companion again. A mock-mode connection can show as connected while producing no device for games or gamepad tester sites.

---

## How to Connect Multiple Devices (2–4 Players)

Ehsaas FIFA Controller supports **up to 4 phones simultaneously** on the same PC for local multiplayer kick-off!

1. Start `start_controller.bat` once on your PC.
2. On **Phone 1**, open `http://<PC_IP>:8080` (or open the APK) — it automatically pairs as **`P1`** (Xbox 360 Controller 1).
3. On **Phone 2**, open the same `http://<PC_IP>:8080` (or APK) — it automatically pairs as **`P2`** (Xbox 360 Controller 2).
4. Repeat for **`P3`** and **`P4`**, then select sides in FIFA / EA FC and play!

---

## Build the Android App

The mobile build uses Vite and locally compiled Tailwind CSS. The generated CSS is committed under `web/` as well, so the Python-hosted browser controller works without a Tailwind CDN.

```powershell
npm ci
npm run build
npx cap add android       # First build only
npx capacitor-assets generate --android --assetPath assets
npx cap sync android
node scripts/configure-android.cjs
cd android
.\gradlew assembleDebug
```

Push a version tag such as `v1.0.2-beta.1` to build APK/EXE artifacts and publish a public prerelease with checksums.
