import "dotenv/config";

const required = ["JWT_SECRET"];
if (!process.env.MONGODB_URI && !process.env.STORAGE_MONGODB_URI) console.warn("Missing env variable: MONGODB_URI");
for (const key of required) {
  if (!process.env[key]) console.warn(`Missing env variable: ${key}`);
}
if (process.env.NODE_ENV === "production" && process.env.JWT_SECRET && process.env.JWT_SECRET.length < 24) {
  console.warn("JWT_SECRET is short. Use at least 24 random characters in production.");
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  // The Vercel Atlas integration prefixes its variable with STORAGE_.
  mongoUri: process.env.MONGODB_URI || process.env.STORAGE_MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  clientUrls: (process.env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((u) => u.trim().replace(/\/$/, ""))
    .filter(Boolean),
  serverUrl: (process.env.SERVER_URL || "http://localhost:5000").replace(/\/$/, ""),
  ssl: {
    // Trimmed because a pasted secret often carries a trailing space or quotes.
    storeId: process.env.SSL_STORE_ID?.trim().replace(/^["']|["']$/g, ""),
    storePass: process.env.SSL_STORE_PASS?.trim().replace(/^["']|["']$/g, ""),
    isLive: process.env.SSL_IS_LIVE === "true",
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  },
};
