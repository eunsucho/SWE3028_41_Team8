// USB 현미경을 꽂았을 때 두피로그가 "이 기기를 열 앱" 후보가 되게 한다.
// 다른 USB 카메라 앱이 깔려 있으면 안드로이드가 그 앱을 먼저 띄우는데(앱이 다른 앱의 팝업을 막을 방법은 없다),
// 두피로그도 후보로 등록해 두면 고르는 창에서 두피로그 + "항상"을 고를 수 있고, 그다음부터는 바로 두피로그로 온다.
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const ACTION = 'android.hardware.usb.action.USB_DEVICE_ATTACHED';

module.exports = function withUsbCameraAttach(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    const main = (app.activity ?? []).find((a) => a.$['android:name'] === '.MainActivity');
    if (!main) return cfg;
    main['intent-filter'] = main['intent-filter'] ?? [];
    const hasFilter = main['intent-filter'].some((f) => (f.action ?? []).some((a) => a.$['android:name'] === ACTION));
    if (!hasFilter) main['intent-filter'].push({ action: [{ $: { 'android:name': ACTION } }] });
    main['meta-data'] = main['meta-data'] ?? [];
    if (!main['meta-data'].some((m) => m.$['android:name'] === ACTION)) {
      main['meta-data'].push({ $: { 'android:name': ACTION, 'android:resource': '@xml/dupilog_uvc_filter' } });
    }
    return cfg;
  });
};
