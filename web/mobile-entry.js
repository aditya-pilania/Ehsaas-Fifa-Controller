import './ws-client.js';

(async function startController() {
  if (window.Capacitor?.isNativePlatform?.()) {
    try {
      const nativeShell = await import('../mobile/nativeShell.js');
      await nativeShell.initNativeShell();
      window.PitchGlassNativeShell = nativeShell;
    } catch (error) {
      console.error('Native controller setup failed:', error);
    }
  }

  await import('./app.js');
})();
