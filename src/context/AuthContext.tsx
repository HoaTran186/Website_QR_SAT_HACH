"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Lock, X } from "lucide-react";

interface AuthContextValue {
  isAdmin: boolean;
  openLoginModal: () => void;
  logoutAdmin: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/admin", { method: "GET", cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active && data?.isAdmin) setIsAdmin(true);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, []);

  const openLoginModal = useCallback(() => {
    setPassword("");
    setError("");
    setModalOpen(true);
  }, []);

  // Secret keyboard shortcut: Ctrl + Shift + A opens Admin login modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        if (!isAdmin) openLoginModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAdmin, openLoginModal]);

  const logoutAdmin = useCallback(() => {
    setIsAdmin(false);
    fetch("/api/auth/admin", { method: "DELETE" }).catch(() => {
      // ignore
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setIsAdmin(true);
        setModalOpen(false);
        setPassword("");
      } else {
        setError(data.error || "Mật khẩu không đúng");
      }
    } catch {
      setError("Không thể kết nối máy chủ xác thực");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ isAdmin, openLoginModal, logoutAdmin }}>
      {children}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Lock className="w-5 h-5 text-blue-700" />
                Đăng nhập Quản trị (Admin)
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Mật khẩu Admin
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu quản trị..."
                  className="w-full px-3.5 py-2.5 border-2 border-slate-300 rounded-xl text-sm font-medium focus:outline-none focus:border-blue-600"
                  autoFocus
                  required
                />
                {error && <p className="text-xs font-semibold text-red-600 mt-1.5">{error}</p>}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-xl text-sm font-bold bg-blue-700 hover:bg-blue-800 text-white disabled:opacity-50 cursor-pointer"
                >
                  {loading ? "Đang kiểm tra..." : "Đăng nhập"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
