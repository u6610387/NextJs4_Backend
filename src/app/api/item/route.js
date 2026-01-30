import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import { NextResponse } from "next/server";

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function POST(req) {
  try {
    const data = await req.json();
    const { itemName, itemCategory, itemPrice } = data;

    if (!itemName || !itemCategory || itemPrice === undefined) {
      return NextResponse.json(
        { message: "Missing mandatory data" },
        { status: 400, headers: corsHeaders }
      );
    }

    const priceNumber = Number(itemPrice);
    if (Number.isNaN(priceNumber)) {
      return NextResponse.json(
        { message: "itemPrice must be a number" },
        { status: 400, headers: corsHeaders }
      );
    }

    const client = await getClientPromise();
    const db = client.db("wad-01");

    const result = await db.collection("item").insertOne({
      itemName: String(itemName).trim(),
      itemCategory: String(itemCategory).trim(),
      itemPrice: priceNumber, // ✅ number เสมอ
      status: "ACTIVE",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return NextResponse.json(
      { id: result.insertedId },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const page = Number(searchParams.get("page") || "1");
    const limit = Number(searchParams.get("limit") || "10");

    const safePage = page < 1 ? 1 : page;
    const safeLimit = limit < 1 ? 10 : Math.min(limit, 50);
    const skip = (safePage - 1) * safeLimit;

    const client = await getClientPromise();
    const db = client.db("wad-01");

    const filter = { status: { $ne: "DELETED" } };

    const total = await db.collection("item").countDocuments(filter);
    const itemsRaw = await db
      .collection("item")
      .find(filter)
      .sort({ _id: -1 })
      .skip(skip)
      .limit(safeLimit)
      .toArray();

    // ✅ normalize ของเก่า: itemPrice string -> number
    const items = itemsRaw.map((it) => ({
      ...it,
      itemPrice: typeof it.itemPrice === "string" ? Number(it.itemPrice) : it.itemPrice,
    }));

    return NextResponse.json(
      {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
        items,
      },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}
