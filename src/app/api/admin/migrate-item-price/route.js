import { getClientPromise } from "@/lib/mongodb";
import { NextResponse } from "next/server";

export async function GET() {
  const client = await getClientPromise();
  const db = client.db("wad-01");

  const docs = await db.collection("item").find({ itemPrice: { $type: "string" } }).toArray();

  let updated = 0;
  for (const d of docs) {
    const num = Number(d.itemPrice);
    if (!Number.isNaN(num)) {
      await db.collection("item").updateOne({ _id: d._id }, { $set: { itemPrice: num } });
      updated++;
    }
  }

  return NextResponse.json({ found: docs.length, updated });
}
