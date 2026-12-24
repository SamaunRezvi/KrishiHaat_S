import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../../config/env.js";
import { Batch } from "../batch/batch.model.js";
import { Crop } from "../crop/crop.model.js";
import { AppError } from "../../utils/AppError.js";
import type { Json } from "../../utils/types.js";

const ASSISTANT_RULES = `You are the Harvest Assistant of KrishiHaat, a Bangladeshi platform where verified farmer groups sell an upcoming harvest directly to city buyers before it is picked.
Rules:
- Answer only about farm produce, the batches listed below, ordering on KrishiHaat, storage and simple recipes. Politely decline anything else.
- Recommend batches only from the list given to you. Never invent a batch, price or farm. If nothing fits, say so and suggest browsing /batches.
- When you recommend a batch, give its title, district, price per kg in BDT, kg available, harvest date and its link in the form /batches/<id>.
- Keep answers short and friendly. Reply in the same language the buyer used (English or Bangla).`;

const WRITER_RULES = `You write product descriptions for KrishiHaat, a farm-to-home harvest pre-order platform in Bangladesh.
Write one honest, appealing description of 60 to 90 words for a harvest batch, using only the facts given. Mention the crop, the district, the quality and how it is packed or handled when given. Plain text only, no headings, no lists, no emojis. Do not promise anything the operator did not state.`;

const TIPS_RULES = `You are the KrishiHaat kitchen helper. For the crop given, write storage tips and two simple recipes a Bangladeshi home cook can make.
Format: a short "Storage" paragraph of 2 to 3 sentences, then "Recipes" with two lines, each a recipe name and one sentence on how to make it. Plain text only, no markdown symbols, no emojis, under 120 words. Stay on food and storage.`;

const PRICE_RULES = `You help farmer groups on KrishiHaat set a fair price per kg in BDT.
Use only the market data given. Suggest one price and a range, then explain in two short sentences. If there is no data for the crop, say so and give a cautious range based on the season and tell the operator it is a rough estimate. Plain text, no emojis, under 70 words.`;

const FALLBACK_MODEL = "gemini-2.5-flash-lite";

function model(systemInstruction: string, name = env.gemini.model) {
  if (!env.gemini.apiKey) throw new AppError(503, "The AI assistant is not configured yet");
  return new GoogleGenerativeAI(env.gemini.apiKey).getGenerativeModel({
    model: name,
    systemInstruction,
  });
}

// Google retires model names for new keys, so a retired GEMINI_MODEL retries once on the current one.
async function withFallback<T>(run: (name: string) => Promise<T>): Promise<T> {
  try {
    return await run(env.gemini.model);
  } catch (err: any) {
    const gone = err?.status === 404 || /\b404\b|no longer available|not found/i.test(String(err?.message || ""));
    if (!gone || env.gemini.model === FALLBACK_MODEL) throw err;
    console.warn(`Gemini model ${env.gemini.model} is unavailable, retrying with ${FALLBACK_MODEL}`);
    return run(FALLBACK_MODEL);
  }
}

// Turns SDK failures into a message the buyer can read.
function friendly(err: any) {
  if (err instanceof AppError) return err;
  const text = String(err?.message || "");
  // Keep the provider's reason in the server log, since the reply to the buyer stays generic.
  console.error("Gemini request failed:", err?.status ?? "", text.slice(0, 300));
  if (err?.status === 429 || /\b429\b|quota|rate limit|resource.?exhausted/i.test(text)) {
    return new AppError(429, "The assistant is busy right now (free limit reached). Please try again in a minute.", text.slice(0, 300));
  }
  return new AppError(502, "The assistant could not answer right now. Please try again.", text.slice(0, 300));
}

async function openBatchContext() {
  const [batches, crops] = await Promise.all([
    Batch.find({ status: "open", availableKg: { $gt: 0 }, harvestDate: { $gt: new Date() } })
      .sort({ harvestDate: 1 })
      .limit(30)
      .lean(),
    Crop.find({ isActive: true }).select("name season category").lean(),
  ]);
  const rows = batches.map(
    (b) =>
      `- id:${b._id} | ${b.title} | crop:${b.cropName} (${b.category}) | district:${b.district} | ${b.pricePerKg} BDT/kg | min ${b.minOrderKg} kg | ${b.availableKg} kg left | harvest ${b.harvestDate.toISOString().slice(0, 10)} | farm:${b.farmName}`,
  );
  const cropRows = crops.map((c) => `- ${c.name} (${c.category}), season ${c.season}`);
  return `Today is ${new Date().toISOString().slice(0, 10)}.\nOPEN BATCHES:\n${rows.join("\n") || "none"}\nCROPS IN CATALOGUE:\n${cropRows.join("\n") || "none"}`;
}

export async function chat({ message, history = [] }: { message?: string; history?: Json[] }) {
  if (!String(message || "").trim()) throw new AppError(400, "Write a question first");
  if (String(message).length > 600) throw new AppError(400, "Please keep the question under 600 characters");

  const context = await openBatchContext();
  const past = history
    .slice(-8)
    .filter((m) => m && typeof m.text === "string" && ["user", "assistant"].includes(m.role))
    .map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.text.slice(0, 1200) }] }));
  // Gemini needs the history to start with a user turn.
  while (past.length && past[0].role !== "user") past.shift();

  try {
    const reply = await withFallback(async (name) => {
      const session = model(`${ASSISTANT_RULES}\n\n${context}`, name).startChat({ history: past });
      const result = await session.sendMessage(String(message).trim());
      return result.response.text();
    });
    return { reply };
  } catch (err) {
    throw friendly(err);
  }
}

export async function describeBatch({ crop, district, quality, notes }: Json) {
  if (!String(crop || "").trim()) throw new AppError(400, "Pick a crop first");
  const facts = [
    `Crop: ${crop}`,
    district && `District: ${district}`,
    quality && `Quality and handling: ${quality}`,
    notes && `Extra notes: ${notes}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const result = await withFallback((name) => model(WRITER_RULES, name).generateContent(facts));
    return { description: result.response.text().trim() };
  } catch (err) {
    throw friendly(err);
  }
}

export async function storageTips(batchId: string) {
  const batch = await Batch.findById(batchId).lean();
  if (!batch) throw new AppError(404, "Batch not found");
  try {
    const result = await withFallback((name) =>
      model(TIPS_RULES, name).generateContent(
        `Crop: ${batch.cropName} (${batch.category}). Grown in ${batch.district}. Harvest date ${batch.harvestDate.toISOString().slice(0, 10)}.`,
      ),
    );
    return { tips: result.response.text().trim() };
  } catch (err) {
    throw friendly(err);
  }
}

export async function priceSuggestion({ cropId, district }: Json) {
  const crop = await Crop.findById(cropId).lean();
  if (!crop) throw new AppError(400, "Pick a crop first");

  const similar = await Batch.aggregate([
    { $match: { cropId: crop._id, status: { $in: ["open", "dispatched", "delivered"] } } },
    { $group: { _id: null, avg: { $avg: "$pricePerKg" }, min: { $min: "$pricePerKg" }, max: { $max: "$pricePerKg" }, count: { $sum: 1 } } },
  ]);
  const market = similar[0]
    ? `${similar[0].count} batches on KrishiHaat, average ${Math.round(similar[0].avg)} BDT/kg, lowest ${similar[0].min}, highest ${similar[0].max}.`
    : "No batches of this crop on KrishiHaat yet.";

  try {
    const result = await withFallback((name) =>
      model(PRICE_RULES, name).generateContent(
        `Crop: ${crop.name}. Season: ${crop.season}. District: ${district || "not given"}. Market data: ${market}`,
      ),
    );
    return { suggestion: result.response.text().trim(), market: similar[0] || null };
  } catch (err) {
    throw friendly(err);
  }
}
