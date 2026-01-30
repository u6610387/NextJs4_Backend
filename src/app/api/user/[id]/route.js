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

// Next 16: params อาจเป็น Promise
async function getId(paramsPromise) {
  const p = await paramsPromise;
  return p?.id ?? p?.itemId ?? null;
}

// รองรับทั้ง _id เป็น ObjectId และ _id เป็น string
function idFilter(id) {
  const oid = toObjectId(id);
  return oid ? { $or: [{ _id: oid }, { _id: id }] } : { _id: id };
}

export async function GET(req, ctx) {
  try {
    const id = await getId(ctx.params);
    if (!id) {
      return NextResponse.json({ message: "Missing id param" }, { status: 400, headers: corsHeaders });
    }

    const client = await getClientPromise();
    const db = client.db("wad-01");

    const item = await db.collection("item").findOne(idFilter(id));
    if (!item || item.status === "DELETED") {
      return NextResponse.json({ message: "Item not found" }, { status: 404, headers: corsHeaders });
    }

    return NextResponse.json(item, { status: 200, headers: corsHeaders });
  } catch (err) {
    return NextResponse.json({ message: err.toString() }, { status: 500, headers: corsHeaders });
  }
}

// ✅ PUT = อัปเดต “เฉพาะ field ที่ส่งมา” (ไม่บังคับส่งครบ)
export async function PUT(req, ctx) {
  try {
    const id = await getId(ctx.params);
    if (!id) {
      return NextResponse.json({ message: "Missing id param" }, { status: 400, headers: corsHeaders });
    }

    const data = await req.json();

    const update = {};
    if (data.itemName !== undefined) update.itemName = String(data.itemName).trim();
    if (data.itemCategory !== undefined) update.itemCategory = String(data.itemCategory).trim();

    if (data.itemPrice !== undefined) {
      const priceNumber = Number(data.itemPrice);
      if (Number.isNaN(priceNumber)) {
        return NextResponse.json({ message: "itemPrice must be a number" }, { status: 400, headers: corsHeaders });
      }
      update.itemPrice = priceNumber;
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ message: "No updatable fields" }, { status: 400, headers: corsHeaders });
    }

    update.updatedAt = new Date();

    const client = await getClientPromise();
    const db = client.db("wad-01");

    const result = await db.collection("item").updateOne(
      { ...idFilter(id), status: { $ne: "DELETED" } },
      { $set: update }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ message: "Item not found" }, { status: 404, headers: corsHeaders });
    }

    return NextResponse.json(
      { modifiedCount: result.modifiedCount, updatedFields: Object.keys(update) },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return NextResponse.json({ message: err.toString() }, { status: 500, headers: corsHeaders });
  }
}

// ✅ PATCH (optional) ให้ใช้ได้เหมือน PUT สำหรับ partial update
export async function PATCH(req, ctx) {
  return PUT(req, ctx);
}

export async function DELETE(req, ctx) {
  try {
    const id = await getId(ctx.params);
    if (!id) {
      return NextResponse.json({ message: "Missing id param" }, { status: 400, headers: corsHeaders });
    }

    const client = await getClientPromise();
    const db = client.db("wad-01");

    const result = await db.collection("item").updateOne(
      idFilter(id),
      { $set: { status: "DELETED", updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return NextResponse.json({ message: "Item not found" }, { status: 404, headers: corsHeaders });
    }

    return NextResponse.json({ deleted: true }, { status: 200, headers: corsHeaders });
  } catch (err) {
    return NextResponse.json({ message: err.toString() }, { status: 500, headers: corsHeaders });
  }
}
