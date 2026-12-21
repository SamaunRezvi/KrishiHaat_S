import { GoogleGenerativeAI } from "@google/generative-ai";
import { env } from "../../config/env.js";
import { Batch } from "../batch/batch.model.js";
import { Crop } from "../crop/crop.model.js";
import { AppError } from "../../utils/AppError.js";

const ASSISTANT_RULES = `You are the Harvest Assistant of KrishiHaat, a Bangladeshi platform where verified farmer groups sell an upcoming harvest directly to city buyers before it is picked.
Rules:
- Answer only about farm produce, the batches listed below, ordering on KrishiHaat, storage and simple recipes. Politely decline anything else.
- Recommend batches only from the list given to you. Never invent a batch, price or farm. If nothing fits, say so and suggest browsing /batches.
- When you recommend a batch, give its title, district, price per kg in BDT, kg available, harvest date and its link in the form /batches/<id>.
- Keep answers short and friendly. Reply in the same language the buyer used (English or Bangla).`;

const WRITER_RULES = `You write product descriptions for KrishiHaat, a farm-to-home harvest pre-order platform in Bangladesh.
Write one honest, appealing description of 60 to 90 words for a harvest batch, using only the facts given. Mention the crop, the district, the quality and how it is packed or handled when given. Plain text only, no headings, no lists, no emojis. Do not promise anything the operator did not state.`;

function model(systemInstruction) {
  if (!env.gemini.apiKey) throw new AppError(503, "The AI assistant is not configured yet");
  return new GoogleGenerativeAI(env.gemini.apiKey).getGenerativeModel({
    model: env.gemini.model,
    systemInstruction,
  });
}

// Turns SDK failures into a message the buyer can read.
function friendly(err) {
  if (err instanceof AppError) return err;
  const text = String(err?.message || "");
  if (err?.status === 429 || /429|quota|rate/i.test(text)) {
    return new AppError(429, "The assistant is busy right now (free limit reached). Please try again in a minute.");
  }
  return new AppError(502, "The assistant could not answer right now. Please try again.");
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

export async function chat({ message, history = [] }) {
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
    const session = model(`${ASSISTANT_RULES}\n\n${context}`).startChat({ history: past });
    const result = await session.sendMessage(String(message).trim());
    return { reply: result.response.text() };
  } catch (err) {
    throw friendly(err);
  }
}

export async function describeBatch({ crop, district, quality, notes }) {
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
    const result = await model(WRITER_RULES).generateContent(facts);
    return { description: result.response.text().trim() };
  } catch (err) {
    throw friendly(err);
  }
}
