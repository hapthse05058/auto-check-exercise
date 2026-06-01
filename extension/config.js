export const DOMAIN_BE_DEV = "http://localhost:3000";
export const DOMAIN_BE_PROD =
  "https://backend-checker-159733287448.asia-southeast1.run.app";
export const ENVIRONMENT = "dev";
export const DOMAIN_BE = ENVIRONMENT === "PROD" ? DOMAIN_BE_PROD : DOMAIN_BE_DEV;
export const EXTENSION_SECRET_KEY = "SuperSecretKey_hongHa_321";

// DEV ONLY: skip Google OAuth + backend and load mock data so the whole UI can
// be tested without logging in. Forced OFF in PROD. Flip to `false` to use the
// real login flow while still in dev.
export const BYPASS_LOGIN = ENVIRONMENT !== "PROD";