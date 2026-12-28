"use client";

import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, Lock, Shield, Trash2, Unlock, UserPlus, Users } from "lucide-react";
import { useExam } from "@/context/ExamContext";

interface ManagedUser {
  id: string;
  username: string;
  full_name: string;
  role: "admin" | "user";
  active: boolean;
  created_at: string;
}

export function UserManagementSection() {
  const { showToast } = useExam();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [newUsername, setNewUsername] = useState<string>("");
  const [newFullName, setNewFullName] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [newRole, setNewRole] = useState<"user" | "admin">("user");
  const [creating, setCreating] = useState<boolean>(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.users)) {
        setUsers(data.users);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername.trim().toLowerCase(),
          fullName: newFullName.trim(),
          password: newPassword,
          role: newRole,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setNewUsername("");
        setNewFullName("");
        setNewPassword("");
        setNewRole("user");
        showToast(`Đã tạo tài khoản "${data.user.username}"!`, "success");
        fetchUsers();
      } else {
        showToast(data.error || "Không thể tạo tài khoản", "error");
      }
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (u: ManagedUser) => {
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, active: !u.active }),
    });
    if (res.ok) {
      showToast(
        u.active ? `Đã khóa tài khoản "${u.username}"` : `Đã mở khóa "${u.username}"`,
        "success"
      );
      fetchUsers();
    }
  };

  const handleResetPassword = async (u: ManagedUser) => {
    const pw = prompt(`Nhập mật khẩu mới cho "${u.username}" (tối thiểu 4 ký tự):`);
    if (!pw) return;
    if (pw.length < 4) {
      showToast("Mật khẩu phải có ít nhất 4 ký tự!", "error");
      return;
    }
    const res = await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, password: pw }),
    });
    if (res.ok) {
      showToast(`Đã đổi mật khẩu cho "${u.username}"!`, "success");
    } else {
      showToast("Lỗi đổi mật khẩu!", "error");
    }
  };

  const handleDelete = async (u: ManagedUser) => {
    if (!confirm(`Xóa vĩnh viễn tài khoản "${u.username}"?`)) return;
    const res = await fetch(`/api/users?id=${encodeURIComponent(u.id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast(`Đã xóa tài khoản "${u.username}"!`);
      fetchUsers();
    }
  };

  return (
    <section className="bg-white/70 backdrop-blur-xl rounded-2xl border border-white/90 shadow-[0_8px_30px_rgb(2,132,199,0.08)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-700" />
            3. Quản lý tài khoản Cán bộ / User ({users.length})
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Tạo tài khoản cho từng cán bộ tra cứu (mật khẩu được mã hóa an toàn trên Supabase)
          </p>
        </div>
      </div>

      {/* Add User Form */}
      <form
        onSubmit={handleCreate}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-white/60 backdrop-blur-md p-3.5 rounded-2xl border border-white/80 shadow-xs mb-4"
      >
        <input
          type="text"
          value={newUsername}
          onChange={(e) => setNewUsername(e.target.value)}
          placeholder="Tên đăng nhập (vd: canbo1)"
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-sky-600"
          required
        />
        <input
          type="text"
          value={newFullName}
          onChange={(e) => setNewFullName(e.target.value)}
          placeholder="Họ tên cán bộ"
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-sky-600"
          required
        />
        <input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Mật khẩu (≥ 4 ký tự)"
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-sky-600"
          required
        />
        <select
          value={newRole}
          onChange={(e) => setNewRole(e.target.value as "user" | "admin")}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        >
          <option value="user">Cán bộ (Tra cứu &amp; Xác nhận)</option>
          <option value="admin">Admin (Toàn quyền)</option>
        </select>
        <button
          type="submit"
          disabled={creating}
          className="px-4 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          {creating ? "Đang tạo..." : "Thêm tài khoản"}
        </button>
      </form>

      {/* Users List */}
      {loading ? (
        <p className="text-sm text-slate-400 py-4 text-center">Đang tải danh sách tài khoản...</p>
      ) : users.length === 0 ? (
        <p className="text-sm text-slate-400 py-4 text-center">
          Chưa có tài khoản cán bộ nào. Hãy thêm tài khoản ở biểu mẫu phía trên.
        </p>
      ) : (
        <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
          {users.map((u) => (
            <div
              key={u.id}
              className={`p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                u.active ? "bg-white" : "bg-slate-50 opacity-75"
              }`}
            >
              <div>
                <div className="font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                  <span>{u.full_name}</span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    @{u.username}
                  </span>
                  {u.role === "admin" ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                      <Shield className="w-3 h-3" /> Admin
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800">
                      Cán bộ
                    </span>
                  )}
                  {!u.active && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">
                      Đã khóa
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleResetPassword(u)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Đổi MK
                </button>
                <button
                  onClick={() => handleToggleActive(u)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 cursor-pointer ${
                    u.active
                      ? "border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800"
                      : "border-green-200 bg-green-50 hover:bg-green-100 text-green-800"
                  }`}
                >
                  {u.active ? (
                    <>
                      <Lock className="w-3.5 h-3.5" /> Khóa
                    </>
                  ) : (
                    <>
                      <Unlock className="w-3.5 h-3.5" /> Mở khóa
                    </>
                  )}
                </button>
                <button
                  onClick={() => handleDelete(u)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-red-200 bg-white hover:bg-red-50 text-red-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Xóa
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
