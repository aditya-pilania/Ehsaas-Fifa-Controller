import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar } from '@capacitor/status-bar';

export async function initNativeShell() {
  try {
    await ScreenOrientation.lock({ orientation: 'landscape' });
  } catch {
    // The browser version can run without native orientation support.
  }

  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.hide();
  } catch {
    // Ignore when running outside the Capacitor shell.
  }

}

export async function enterFullscreen() {
  try {
    await ScreenOrientation.lock({ orientation: 'landscape' });
  } catch {}

  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Fullscreen may be unavailable in a browser or restricted WebView.
  }
}
