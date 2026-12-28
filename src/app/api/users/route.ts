import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { supabase } from "@/lib/supabase";
import {
  hashPassword,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "@/lib/adminSession";

async function requireAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = verifySessionToken(token);
  if (!session || session.role !== "admin") return null;
  return session;
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }
  if (!supabase) {
    return NextResponse.json({ error: "Chưa cấu hình Supabase" }, { status: 500 });
  }

  const { data, error } = await supabase
    .from("qr_sh_users")
    .select("id, username, full_name, role, active, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ users: data || [] });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }
  if (!supabase) {
    return NextResponse.json({ error: "Chưa cấu hình Supabase" }, { status: 500 });
  }

  try {
    const body = await request.json();
    const username = String(body?.username || "").trim().toLowerCase();
    const fullName = String(body?.fullName || "").trim();
    const password = String(body?.password || "");
    const role = body?.role === "admin" ? "admin" : "user";

    if (!username || !/^[a-z0-9._-]{3,32}$/.test(username)) {
      return NextResponse.json(
        { error: "Tên đăng nhập phải từ 3-32 ký tự (chữ thường, số, ., _, -)" },
        { status: 400 }
      );
    }
    if (username === "admin") {
      return NextResponse.json(
        { error: "Tên 'admin' là tài khoản hệ thống mặc định" },
        { status: 400 }
      );
    }
    if (password.length < 4) {
      return NextResponse.json(
        { error: "Mật khẩu phải có ít nhất 4 ký tự" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("qr_sh_users")
      .insert({
        username,
        full_name: fullName || username,
        password_hash: hashPassword(password),
        role,
        active: true,
      })
      .select("id, username, full_name, role, active, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: "Tên đăng nhập này đã tồn tại" },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, user: data });
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }
  if (!supabase) {
    return NextResponse.json({ error: "Chưa cấu hình Supabase" }, { status: 500 });
  }

  try {
    const body = await request.json();
    const id = String(body?.id || "");
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID tài khoản" }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (typeof body.active === "boolean") updates.active = body.active;
    if (body.role === "admin" || body.role === "user") updates.role = body.role;
    if (typeof body.fullName === "string" && body.fullName.trim()) {
      updates.full_name = body.fullName.trim();
    }
    if (typeof body.password === "string" && body.password.length >= 4) {
      updates.password_hash = hashPassword(body.password);
    }

    const { data, error } = await supabase
      .from("qr_sh_users")
      .update(updates)
      .eq("id", id)
      .select("id, username, full_name, role, active, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, user: data });
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }
  if (!supabase) {
    return NextResponse.json({ error: "Chưa cấu hình Supabase" }, { status: 500 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ error: "Thiếu ID tài khoản" }, { status: 400 });
  }

  const { error } = await supabase.from("qr_sh_users").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
