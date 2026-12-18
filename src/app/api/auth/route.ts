import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  isPinEnabled,
  SESSION_COOKIE_NAME,
  verifyPinInput,
  verifySessionToken,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const authenticated = await verifySessionToken(token);
  return NextResponse.json({
    pinEnabled: isPinEnabled(),
    authenticated,
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { pin?: string };
  const pin = typeof body.pin === "string" ? body.pin : "";

  if (!verifyPinInput(pin)) {
    return NextResponse.json({ error: "PIN salah" }, { status: 401 });
  }

  const token = await createSessionToken();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
