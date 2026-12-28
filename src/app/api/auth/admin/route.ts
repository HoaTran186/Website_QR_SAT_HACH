import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SEC,
  verifySessionToken,
} from "@/lib/adminSession";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return NextResponse.json({ isAdmin: verifySessionToken(token) });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const password = String(body?.password || "");
    const expected = process.env.ADMIN_PASSWORD || "admin123";

    if (password && password === expected) {
      const token = createSessionToken();
      const res = NextResponse.json({ ok: true, isAdmin: true });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: SESSION_MAX_AGE_SEC,
      });
      return res;
    }

    return NextResponse.json(
      { ok: false, error: "Mật khẩu Admin không đúng" },
      { status: 401 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Yêu cầu không hợp lệ" },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, isAdmin: false });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
