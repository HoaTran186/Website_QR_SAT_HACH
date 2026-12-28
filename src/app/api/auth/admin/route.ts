import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { supabase } from "@/lib/supabase";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SEC,
  verifyPassword,
  verifySessionToken,
  type SessionInfo,
} from "@/lib/adminSession";

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);
  return NextResponse.json({
    authenticated: session !== null,
    role: session?.role || null,
    isAdmin: session?.role === "admin",
    username: session?.username || "",
    fullName: session?.fullName || "",
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawUsername = String(body?.username || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const adminPassword = process.env.ADMIN_PASSWORD || "admin123";

    if (!password) {
      return NextResponse.json(
        { ok: false, error: "Vui lòng nhập mật khẩu" },
        { status: 400 }
      );
    }

    let session: SessionInfo | null = null;

    // 1. Built-in Super Admin account (username "admin" or empty)
    if ((!rawUsername || rawUsername === "admin") && password === adminPassword) {
      session = { role: "admin", username: "admin", fullName: "Quản trị viên" };
    } else if (rawUsername && supabase) {
      // 2. Lookup user in Supabase qr_sh_users table
      const { data: userRow, error } = await supabase
        .from("qr_sh_users")
        .select("username, full_name, password_hash, role, active")
        .eq("username", rawUsername)
        .maybeSingle();

      if (!error && userRow) {
        if (!userRow.active) {
          return NextResponse.json(
            { ok: false, error: "Tài khoản này đã bị khóa. Liên hệ Admin." },
            { status: 403 }
          );
        }
        if (verifyPassword(password, userRow.password_hash)) {
          session = {
            role: userRow.role === "admin" ? "admin" : "user",
            username: userRow.username,
            fullName: userRow.full_name || userRow.username,
          };
        }
      }
    }

    if (session) {
      const token = createSessionToken(session);
      const res = NextResponse.json({
        ok: true,
        authenticated: true,
        role: session.role,
        isAdmin: session.role === "admin",
        username: session.username,
        fullName: session.fullName,
      });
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
      { ok: false, error: "Tên đăng nhập hoặc mật khẩu không đúng" },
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
  const res = NextResponse.json({
    ok: true,
    authenticated: false,
    role: null,
    isAdmin: false,
  });
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
