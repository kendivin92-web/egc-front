const PRODUCTION_API_URL = "https://optimistic-enjoyment-production-8de52330.up.railway.app";
const EGCTEST_API_URL = "https://api-egctest.trasenel.cg";

const getProductionApiUrl = () => {
  const hostname = typeof window === "undefined" ? "" : window.location.hostname;
  return hostname === "egctest.trasenel.cg" ? EGCTEST_API_URL : PRODUCTION_API_URL;
};

export const API_URL = (
  import.meta.env.VITE_API_URL
  || (import.meta.env.DEV ? "http://localhost:8080" : getProductionApiUrl())
).replace(/\/+$/, "");

export const YOUTUBE_CHANNEL_URL =
  import.meta.env.VITE_YOUTUBE_CHANNEL_URL
  || "https://www.youtube.com/@egliseglorieuseduchrist";
