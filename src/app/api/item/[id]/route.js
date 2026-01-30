import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

function toObjectId(id) {
  try {
    return new ObjectId(id);
  } catch {
    return null;
  }
}

// รองรับทั้ง _id เป็น ObjectId และ _id เป็น string
function idFilter(id) {
  const oid = toObjectId(id);
  return oid ? { $or: [{ _id: oid }, { _id: id }] } : { _id: id };
}

// ✅ Next 16 (บางเคส params เป็น Promise) ต้อง await ก่อน
async function getId(paramsPromise) {
  const p = await paramsPromise; // <-- สำคัญ
  return p?.id ?? p?.itemId ?? null; // รองรับกรณีโฟลเดอร์ตั้งชื่อ [itemId]
}

export async function GET(req, ctx) {
  try {
    const id = await getId(ctx.params);
    if (!id) {
      return NextResponse.json(
        { message: "Missing id param" },
        { status: 400, headers: corsHeaders }
      );
    }

    const client = await getClientPromise();
    const db = client.db("wad-01");

    const item = await db.collection("item").findOne(idFilter(id));
    if (!item || item.status === "DELETED") {
      return NextResponse.json(
        { message: "Item not found" },
        { status: 404, headers: corsHeaders }
      );
    }

    // normalize เผื่อ itemPrice เคยเป็น string
    const normalized = {
      ...item,
      itemPrice: typeof item.itemPrice === "string" ? Number(item.itemPrice) : item.itemPrice,
    };

    return NextResponse.json(normalized, { status: 200, headers: corsHeaders });
  } catch (err) {
    return NextResponse.json(
      { message: err.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function PUT(req, ctx) {
  try {
    const id = await getId(ctx.params);
    if (!id) {
      return NextResponse.json(
        { message: "Missing id param" },
        { status: 400, headers: corsHeaders }
      );
    }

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

    const result = await db.collection("item").updateOne(
      { ...idFilter(id), status: { $ne: "DELETED" } },
      {
        $set: {
          itemName: String(itemName).trim(),
          itemCategory: String(itemCategory).trim(),
          itemPrice: priceNumber,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json(
        { message: "Item not found" },
        { status: 404, headers: corsHeaders }
      );
    }

    return NextResponse.json(
      { modifiedCount: result.modifiedCount },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}

export async function DELETE(req, ctx) {
  try {
    const id = await getId(ctx.params);
    if (!id) {
      return NextResponse.json(
        { message: "Missing id param" },
        { status: 400, headers: corsHeaders }
      );
    }

    const client = await getClientPromise();
    const db = client.db("wad-01");

    const exists = await db.collection("item").findOne(idFilter(id));
    if (!exists) {
      return NextResponse.json(
        { message: "Item not found" },
        { status: 404, headers: corsHeaders }
      );
    }

    const result = await db.collection("item").updateOne(
      idFilter(id),
      { $set: { status: "DELETED", updatedAt: new Date() } }
    );

    return NextResponse.json(
      { deleted: true, modifiedCount: result.modifiedCount },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}
