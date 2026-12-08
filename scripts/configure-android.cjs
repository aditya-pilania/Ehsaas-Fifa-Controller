const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const config = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const manifestPath = path.join(root, 'android/app/src/main/AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf8');

if (!manifest.includes('android:usesCleartextTraffic=')) {
  manifest = manifest.replace('<application', '<application android:usesCleartextTraffic="true"');
}
manifest = manifest.replace(/(<activity\b[^>]*android:name="\.MainActivity"[^>]*)(>)/, (match, start, end) => {
  if (start.includes('android:screenOrientation=')) return match;
  return `${start} android:screenOrientation="landscape"${end}`;
});
fs.writeFileSync(manifestPath, manifest);

const appGradlePath = path.join(root, 'android/app/build.gradle');
let appGradle = fs.readFileSync(appGradlePath, 'utf8');
const runNumber = Math.max(1, Number(process.env.GITHUB_RUN_NUMBER) || 1);
const refName = process.env.GITHUB_REF_NAME || packageJson.version;
const versionName = refName.startsWith('v') ? refName.slice(1) : packageJson.version;
appGradle = appGradle.replace(/versionCode\s+\d+/, `versionCode ${runNumber}`);
appGradle = appGradle.replace(/versionName\s+["'][^"']+["']/, `versionName "${versionName}"`);
fs.writeFileSync(appGradlePath, appGradle);

const activityPath = path.join(root, 'android/app/src/main/java', config.appId.replaceAll('.', '/'), 'MainActivity.java');
fs.mkdirSync(path.dirname(activityPath), { recursive: true });
fs.writeFileSync(activityPath, `package ${config.appId};

import android.os.Bundle;
import android.view.View;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    hideSystemBars();
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) hideSystemBars();
  }

  private void hideSystemBars() {
    getWindow().getDecorView().setSystemUiVisibility(
      View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        | View.SYSTEM_UI_FLAG_FULLSCREEN
        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
    );
  }
}
`);
