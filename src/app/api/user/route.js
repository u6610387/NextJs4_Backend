import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import bcrypt from "bcrypt";
import { NextResponse } from "next/server";

/**
 * POST /api/user
 * สมัคร user ใหม่
 */
export async function POST(req) {
  const data = await req.json();

  const { username, email, password, firstname, lastname } = data;

  if (!username || !email || !password) {
    return NextResponse.json(
      { message: "Missing mandatory data" },
      { status: 400, headers: corsHeaders }
    );
  }

  try {
    const client = await getClientPromise();
    const db = client.db("wad-01");

    const result = await db.collection("user").insertOne({
      username,
      email,
      password: await bcrypt.hash(password, 10),
      firstname,
      lastname,
      status: "ACTIVE",
    });

    return NextResponse.json(
      { id: result.insertedId },
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return NextResponse.json(
      { message: err.toString() },
      { status: 400, headers: corsHeaders }
    );
  }
}

/**
 * GET /api/user
 * ดึง user ทั้งหมด
 */
export async function GET() {
  try {
    const client = await getClientPromise();
    const db = client.db("wad-01");

    const users = await db
      .collection("user")
      .find({})
      .project({ password: 0 }) // ไม่ส่ง password
      .toArray();

    return NextResponse.json(users, {
      status: 200,
      headers: corsHeaders,
    });
  } catch (err) {
    return NextResponse.json(
      { message: err.toString() },
      { status: 500, headers: corsHeaders }
    );
  }
}
