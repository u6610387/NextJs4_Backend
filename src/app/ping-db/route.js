import { getClientPromise } from "@/lib/mongodb";
import { NextResponse } from "next/server";

export async function GET() {
  const client = await getClientPromise();
  const db = client.db("wad-01");
  const collections = await db.collections();
  return NextResponse.json({ ok: true, collections: collections.map(c => c.collectionName) });
}