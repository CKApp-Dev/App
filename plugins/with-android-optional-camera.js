const { withAndroidManifest } = require('expo/config-plugins');

// expo-image-picker asks for CAMERA (筆記's 拍照), and Google Play reads that
// permission as needing both of these unless the manifest says otherwise.
const FEATURES = ['android.hardware.camera', 'android.hardware.camera.autofocus'];

// Taking a photo is one way to add a picture to a note, so a device without a
// camera (some tablets, Chromebooks) must still be able to install the app.
module.exports = function withAndroidOptionalCamera(config) {
  return withAndroidManifest(config, (modConfig) => {
    const { manifest } = modConfig.modResults;
    const others = (manifest['uses-feature'] ?? []).filter(
      (feature) => !FEATURES.includes(feature.$['android:name']),
    );

    manifest['uses-feature'] = [
      ...others,
      ...FEATURES.map((name) => ({ $: { 'android:name': name, 'android:required': 'false' } })),
    ];

    return modConfig;
  });
};
