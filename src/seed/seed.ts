// Fills crops, batches, orders and payments. Accounts are created first by
// the client seed script (npm run seed in /client) because BetterAuth owns passwords.
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { User } from "../modules/user/user.model.js";
import { Crop } from "../modules/crop/crop.model.js";
import { Batch } from "../modules/batch/batch.model.js";
import { Order } from "../modules/order/order.model.js";
import { Payment } from "../modules/payment/payment.model.js";

// Photos are served by the client from public/crops.
const img = (word: string, _n?: number) => `/crops/${word}.jpg`;
const days = (n: number) => new Date(Date.now() + n * 86400000);

const cropData = [
  { name: "Himsagar Mango", category: "Fruit", season: "May to July", word: "mango", description: "Sweet, fibre-free mango with a rich aroma." },
  { name: "Lychee", category: "Fruit", season: "June", word: "lychee", description: "Juicy Bombai and China-3 lychee, picked at first ripeness." },
  { name: "Chinigura Rice", category: "Rice & Grain", season: "November to December", word: "rice", description: "Small grain aromatic rice for polao and payesh." },
  { name: "Sundarbans Honey", category: "Honey & Dairy", season: "April to May", word: "honey", description: "Raw wild honey collected by licensed honey gatherers." },
  { name: "Hilsa", category: "Fish", season: "August to October", word: "hilsa", description: "Fresh river hilsa, iced on the boat." },
  { name: "Green Chilli", category: "Spice", season: "December to March", word: "chilli", description: "Sharp, fresh green chilli picked at first ripeness." },
  { name: "Brinjal", category: "Vegetable", season: "October to February", word: "brinjal", description: "Long purple brinjal, picked the morning it ships." },
  { name: "Guava", category: "Fruit", season: "August to October", word: "guava", description: "Crunchy Kazi guava with a mild sweet taste." },
];

const batchData = [
  // crop, title, district, harvest in days, total, available, price, min, delivery, status, operator index
  ["Himsagar Mango", "Rajshahi Himsagar Mango, early harvest", "Rajshahi", 12, 2000, 1460, 120, 5, 150, "open", 0],
  ["Himsagar Mango", "Chapainawabganj Himsagar, tree-ripened", "Chapainawabganj", 20, 1500, 1500, 110, 10, 150, "open", 0],
  ["Lychee", "Dinajpur Bombai Lychee, 20 kg crates", "Dinajpur", 9, 800, 340, 180, 5, 120, "open", 0],
  ["Chinigura Rice", "Kurigram Chinigura, new crop", "Kurigram", 30, 3000, 2800, 135, 10, 200, "open", 0],
  ["Sundarbans Honey", "Khulna Sundarbans wild honey", "Khulna", 15, 300, 120, 950, 1, 100, "open", 1],
  ["Hilsa", "Chandpur Padma hilsa, iced", "Chandpur", 6, 500, 0, 1800, 2, 250, "open", 1],
  ["Green Chilli", "Bogura green chilli, first picking", "Bogura", 8, 600, 410, 90, 5, 100, "open", 0],
  ["Brinjal", "Jashore long brinjal", "Jashore", 5, 700, 700, 55, 5, 100, "open", 1],
  ["Guava", "Pirojpur Kazi guava", "Pirojpur", 18, 900, 760, 75, 5, 120, "open", 1],
  ["Himsagar Mango", "Naogaon Himsagar, premium grade", "Naogaon", 24, 900, 900, 135, 5, 150, "open", 1],
  ["Brinjal", "Bogura round brinjal, organic", "Bogura", 7, 400, 230, 60, 5, 100, "open", 0],
  ["Green Chilli", "Jhenaidah chilli, extra hot", "Jhenaidah", 11, 350, 350, 95, 5, 100, "open", 1],
  ["Lychee", "Rangpur lychee, bulk lot", "Rangpur", -3, 600, 120, 160, 10, 150, "dispatched", 0],
  ["Himsagar Mango", "Satkhira Himsagar, second lot", "Satkhira", -2, 400, 0, 125, 5, 150, "dispatched", 1],
  ["Sundarbans Honey", "Bagerhat spring honey", "Bagerhat", -20, 200, 40, 900, 1, 100, "delivered", 1],
  ["Chinigura Rice", "Thakurgaon Chinigura, last season", "Thakurgaon", -30, 1200, 0, 130, 10, 200, "delivered", 0],
  ["Hilsa", "Barishal hilsa, storm hit", "Barishal", -5, 300, 300, 1700, 2, 250, "cancelled", 1],
];

// Bangla titles for the demo batches.
const titleBn: Record<string, string> = {
  "Rajshahi Himsagar Mango, early harvest": "রাজশাহীর হিমসাগর আম, আগাম ফলন",
  "Chapainawabganj Himsagar, tree-ripened": "চাঁপাইনবাবগঞ্জের হিমসাগর, গাছপাকা",
  "Dinajpur Bombai Lychee, 20 kg crates": "দিনাজপুরের বোম্বাই লিচু, ২০ কেজির ক্রেট",
  "Kurigram Chinigura, new crop": "কুড়িগ্রামের চিনিগুঁড়া চাল, নতুন ফসল",
  "Khulna Sundarbans wild honey": "খুলনার সুন্দরবনের বুনো মধু",
  "Chandpur Padma hilsa, iced": "চাঁদপুরের পদ্মার ইলিশ, বরফে রাখা",
  "Bogura green chilli, first picking": "বগুড়ার কাঁচা মরিচ, প্রথম তোলা",
  "Jashore long brinjal": "যশোরের লম্বা বেগুন",
  "Pirojpur Kazi guava": "পিরোজপুরের কাজী পেয়ারা",
  "Naogaon Himsagar, premium grade": "নওগাঁর হিমসাগর, প্রিমিয়াম মান",
  "Bogura round brinjal, organic": "বগুড়ার গোল বেগুন, জৈব চাষের",
  "Jhenaidah chilli, extra hot": "ঝিনাইদহের কাঁচা মরিচ, বেশি ঝাল",
  "Rangpur lychee, bulk lot": "রংপুরের লিচু, বড় লট",
  "Satkhira Himsagar, second lot": "সাতক্ষীরার হিমসাগর, দ্বিতীয় লট",
  "Bagerhat spring honey": "বাগেরহাটের বসন্তের মধু",
  "Thakurgaon Chinigura, last season": "ঠাকুরগাঁওয়ের চিনিগুঁড়া চাল, গত মৌসুমের",
  "Barishal hilsa, storm hit": "বরিশালের ইলিশ, ঝড়ে ক্ষতিগ্রস্ত",
};

async function run() {
  await connectDB();

  const operators = await User.find({ role: "operator", isVerified: true }).sort({ email: 1 }).limit(2).lean();
  const buyers = await User.find({ role: "user" }).sort({ email: 1 }).limit(3).lean();
  if (operators.length < 2 || buyers.length < 2) {
    throw new Error("Create the demo accounts first: run `npm run seed` in /client, then run this again.");
  }

  await Promise.all([Crop.deleteMany({}), Batch.deleteMany({}), Order.deleteMany({}), Payment.deleteMany({})]);

  const crops = await Crop.insertMany(
    cropData.map((c, i) => ({ name: c.name, category: c.category, season: c.season, description: c.description, image: img(c.word, i + 1) })),
  );
  const cropByName: Record<string, any> = Object.fromEntries(crops.map((c) => [c.name, c]));
  const wordByName: Record<string, string> = Object.fromEntries(cropData.map((c) => [c.name, c.word]));

  const batches = await Batch.insertMany(
    batchData.map(([crop, title, district, d, totalKg, availableKg, pricePerKg, minOrderKg, deliveryCharge, status, op], i) => {
      const c = cropByName[crop];
      const o = (operators as any[])[op as number];
      return {
        cropId: c._id,
        cropName: c.name,
        category: c.category,
        title,
        titleBn: titleBn[title as string] || "",
        description: `${c.description} Grown in ${district}, packed on the day of harvest and handed to our courier partner. Orders close on the harvest date.`,
        image: img(wordByName[crop], 20 + i),
        district,
        harvestDate: days(Number(d)),
        totalKg,
        availableKg,
        pricePerKg,
        minOrderKg,
        deliveryCharge,
        status,
        operatorName: o.name,
        operatorEmail: o.email,
        farmName: o.farmName,
      };
    }),
  );

  // Paid orders for every batch that has sold kg. Kg split between two buyers.
  const orders = [];
  const payments = [];
  let n = 0;
  for (const b of batches) {
    const sold = b.totalKg - b.availableKg;
    if (b.status === "cancelled" || sold <= 0) continue;
    const parts = sold > 1 ? [Math.ceil(sold / 2), sold - Math.ceil(sold / 2)] : [sold];
    parts.forEach((kg, idx) => {
      const buyer = buyers[idx % buyers.length];
      const status = b.status === "open" ? "confirmed" : b.status;
      const totalAmount = kg * b.pricePerKg + b.deliveryCharge;
      const tranId = `KHSEED${String(++n).padStart(4, "0")}`;
      const order = new Order({
        batchId: b._id, batchTitle: b.title, cropName: b.cropName, image: b.image, harvestDate: b.harvestDate,
        operatorEmail: b.operatorEmail, farmName: b.farmName,
        buyerName: buyer.name, buyerEmail: buyer.email, buyerPhone: buyer.phone || "01700000000",
        deliveryAddress: buyer.address || "House 12, Road 4", deliveryDistrict: buyer.district || "Dhaka",
        quantityKg: kg, pricePerKg: b.pricePerKg, deliveryCharge: b.deliveryCharge, totalAmount,
        status, paymentStatus: "paid", tranId,
        ...(status === "delivered" && idx === 0 ? { rating: 5, review: "Fresh and well packed. Arrived on the promised day.", reviewedAt: new Date() } : {}),
        ...(status === "delivered" && idx === 1 ? { rating: 4, review: "Good quality, delivery was a little late.", reviewedAt: new Date() } : {}),
      });
      orders.push(order);
      payments.push({
        orderId: order._id, batchId: b._id, tranId, valId: `VAL${tranId}`, amount: totalAmount, currency: "BDT",
        status: "VALID", cardType: ["bKash", "VISA", "Nagad"][n % 3], buyerEmail: buyer.email,
        operatorEmail: b.operatorEmail, cropName: b.cropName,
      });
    });
  }

  // One failed and one cancelled attempt so the transaction tables show every status.
  const sample = batches[0];
  for (const status of ["FAILED", "CANCELLED"]) {
    const tranId = `KHSEED${String(++n).padStart(4, "0")}`;
    const order = new Order({
      batchId: sample._id, batchTitle: sample.title, cropName: sample.cropName, image: sample.image,
      harvestDate: sample.harvestDate, operatorEmail: sample.operatorEmail, farmName: sample.farmName,
      buyerName: buyers[0].name, buyerEmail: buyers[0].email, buyerPhone: "01700000000",
      deliveryAddress: "House 12, Road 4", deliveryDistrict: "Dhaka", quantityKg: 5,
      pricePerKg: sample.pricePerKg, deliveryCharge: sample.deliveryCharge,
      totalAmount: 5 * sample.pricePerKg + sample.deliveryCharge, status: "failed", paymentStatus: "unpaid", tranId,
    });
    orders.push(order);
    payments.push({
      orderId: order._id, batchId: sample._id, tranId, amount: order.totalAmount, currency: "BDT", status,
      buyerEmail: buyers[0].email, operatorEmail: sample.operatorEmail, cropName: sample.cropName,
    });
  }

  await Order.insertMany(orders);
  await Payment.insertMany(payments);
  console.log(`Seeded ${crops.length} crops, ${batches.length} batches, ${orders.length} orders, ${payments.length} payments`);
}

run()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
