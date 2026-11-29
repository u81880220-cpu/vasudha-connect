const app = require("./app.json");
const fs = require("node:fs");

module.exports = ({ config }) => {
  const base = { ...app.expo, ...config };
  const androidMapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;

  // Configure the Android Maps SDK key through Expo's supported app config.
  const android = { ...(base.android || {}) };
  if (androidMapsKey) {
    android.config = {
      ...(android.config || {}),
      googleMaps: {
        ...((android.config && android.config.googleMaps) || {}),
        apiKey: androidMapsKey
      }
    };
  }

  // The CI workflow injects this file from the private
  // GOOGLE_SERVICES_JSON_BASE64 Actions secret before Expo prebuild.
  const googleServicesFile = "./google-services.json";
  if (fs.existsSync(googleServicesFile)) {
    android.googleServicesFile = googleServicesFile;
  }

  return { ...base, android };
};
