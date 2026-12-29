export const APP_VERSION = "1.3.25";
export const ANDROID_MIN_VERSION = "7.0";
export const ANDROID_MIN_API = 24;

const releaseBaseUrl = (
  import.meta.env.VITE_ANDROID_RELEASE_BASE_URL
  || "https://github.com/spartiatesupreme-dotcom/egc-mobile-/releases/latest/download"
).replace(/\/+$/, "");

export const ANDROID_APK_VARIANTS = [
  {
    name: "ARM64 · 64 bits",
    architecture: "arm64-v8a",
    fileName: "EGC-Android-arm64-v8a.apk",
    size: "72,1 Mo",
    description: "Téléphones Android récents — version recommandée.",
    recommended: true,
  },
  {
    name: "ARMv7 · 32 bits",
    architecture: "armeabi-v7a",
    fileName: "EGC-Android-armeabi-v7a.apk",
    size: "64,0 Mo",
    description: "Téléphones Android avec processeur ARM 32 bits.",
    recommended: false,
  },
  {
    name: "x86_64",
    architecture: "x86_64",
    fileName: "EGC-Android-x86_64.apk",
    size: "77,6 Mo",
    description: "Appareils Android Intel/AMD et émulateurs 64 bits.",
    recommended: false,
  },
];

export function getAndroidApkUrl(fileName) {
  const isPublishedVariant = ANDROID_APK_VARIANTS.some(
    (variant) => variant.fileName === fileName,
  );
  if (!isPublishedVariant) {
    throw new RangeError(`APK Android non répertorié : ${fileName}`);
  }
  if (import.meta.env.DEV) return `/downloads/${fileName}`;
  return `${releaseBaseUrl}/${fileName}`;
}

export const GOOGLE_PLAY_URL = import.meta.env.VITE_ANDROID_PLAY_STORE_URL
  || "https://play.google.com/store/search?q=Eglise%20Glorieuse%20du%20Christ&c=apps";
export const APP_STORE_URL = import.meta.env.VITE_IOS_APP_STORE_URL
  || "https://apps.apple.com/search?term=eglise%20glorieuse%20du%20christ";
