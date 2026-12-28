import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const password = String(body?.password || "");
    const expected = process.env.ADMIN_PASSWORD || "admin123";

    if (password && password === expected) {
      return NextResponse.json({ ok: true });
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
