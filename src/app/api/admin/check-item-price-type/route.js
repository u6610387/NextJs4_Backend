import { getClientPromise } from "@/lib/mongodb";
import { NextResponse } from "next/server";

export async function GET() {
  const client = await getClientPromise();
  const db = client.db("wad-01");

  const sample = await db.collection("item").find({}).limit(20).toArray();

  const summary = sample.map((d) => ({
    id: d._id,
    itemName: d.itemName,
    itemPrice: d.itemPrice,
    jsType: typeof d.itemPrice,
  }));

  return NextResponse.json({ count: sample.length, summary });
}
