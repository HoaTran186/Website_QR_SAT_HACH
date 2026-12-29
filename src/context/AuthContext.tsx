"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Loader2, Lock, User, X } from "lucide-react";
import { animatePop, animateShake } from "@/lib/animations";

type Role = "admin" | "user" | null;

interface AuthContextValue {
  authenticated: boolean;
  role: Role;
  isAdmin: boolean;
  username: string;
  fullName: string;
  openLoginModal: () => void;
  logoutAdmin: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [role, setRole] = useState<Role>(null);
  const [username, setUsername] = useState<string>("");
  const [fullName, setFullName] = useState<string>("");

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [loginUsername, setLoginUsername] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const loginCardRef = useRef<HTMLDivElement>(null);

  const authenticated = role !== null;
  const isAdmin = role === "admin";

  useEffect(() => {
    if (authChecked && !authenticated && loginCardRef.current) {
      animatePop(loginCardRef.current, { duration: 540, fromScale: 0.94 });
    }
  }, [authChecked, authenticated]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/admin", { method: "GET", cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (active) {
          setRole(data?.role === "admin" || data?.role === "user" ? data.role : null);
          setUsername(data?.username || "");
          setFullName(data?.fullName || "");
          setAuthChecked(true);
        }
      })
      .catch(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const openLoginModal = useCallback(() => {
    setLoginUsername("admin");
    setPassword("");
    setError("");
    setModalOpen(true);
  }, []);

  // Secret keyboard shortcut: Ctrl + Shift + A opens upgrade-to-Admin modal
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
    setRole(null);
    setUsername("");
    setFullName("");
    setLoginUsername("");
    setPassword("");
    setError("");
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
        body: JSON.stringify({ username: loginUsername.trim(), password }),
      });
      const data = await res.json();
      if (res.ok && data.ok && (data.role === "admin" || data.role === "user")) {
        setRole(data.role);
        setUsername(data.username || "");
        setFullName(data.fullName || "");
        setModalOpen(false);
        setPassword("");
      } else {
        setError(data.error || "Tên đăng nhập hoặc mật khẩu không đúng");
        animateShake(loginCardRef.current);
      }
    } catch {
      setError("Không thể kết nối máy chủ xác thực");
      animateShake(loginCardRef.current);
    } finally {
      setLoading(false);
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-7 h-7 animate-spin text-sky-700" />
        <p className="text-sm font-medium">Đang kiểm tra phiên đăng nhập...</p>
      </div>
    );
  }

  // Full-screen Login Gate when not authenticated
  if (!authenticated) {
    return (
      <div
        className="min-h-screen relative flex items-center justify-center p-4 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/login-bg.jpg')" }}
      >
        {/* Dark atmospheric glass overlay over full-screen photo */}
        <div className="absolute inset-0 bg-gradient-to-br from-sky-950/75 via-sky-900/60 to-slate-900/70 backdrop-blur-[2px]" />

        {/* Centered Frosted Glass Login Card */}
        <div
          ref={loginCardRef}
          className="relative z-10 bg-white/92 backdrop-blur-xl rounded-3xl shadow-[0_20px_60px_rgba(2,132,199,0.28)] border border-white/80 w-full max-w-md p-6 sm:p-8"
        >
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-20 h-20 rounded-full bg-white p-1.5 shadow-lg ring-4 ring-sky-100 mb-3 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-icon.png"
                alt="Logo Trung Tâm Sông Tiền"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="text-xs font-extrabold tracking-wide text-sky-700 uppercase">
              Trung Tâm Đào Tạo &amp; Sát Hạch Lái Xe
            </div>
            <div className="text-2xl font-black tracking-tight text-amber-500 leading-tight">
              SÔNG TIỀN
            </div>
            <div className="w-16 h-1 rounded-full bg-gradient-to-r from-sky-500 via-sky-600 to-amber-400 my-2.5" />
            <p className="text-xs text-slate-500">
              Hệ thống Quản lý &amp; QR Sát hạch GPLX
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Tên đăng nhập
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-sky-600/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập..."
                  className="w-full pl-10 pr-4 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/15 transition"
                  autoFocus
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-sky-600/70 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu..."
                  className="w-full pl-10 pr-4 py-2.5 bg-white/90 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-500/15 transition"
                  required
                />
              </div>
              {error && <p className="text-xs font-semibold text-red-600 mt-1.5">{error}</p>}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-sm font-bold bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-700 hover:to-blue-800 text-white shadow-md shadow-sky-600/25 disabled:opacity-50 transition cursor-pointer"
            >
              {loading ? "Đang xác thực..." : "Đăng nhập"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <AuthContext.Provider
      value={{ authenticated, role, isAdmin, username, fullName, openLoginModal, logoutAdmin }}
    >
      {children}

      {/* Modal to switch from User -> Admin */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Lock className="w-5 h-5 text-sky-700" />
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
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Tên đăng nhập
                </label>
                <input
                  type="text"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  className="w-full px-3.5 py-2 border-2 border-slate-300 rounded-xl text-sm font-medium focus:outline-none focus:border-sky-600"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Mật khẩu Admin
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu quản trị..."
                  className="w-full px-3.5 py-2 border-2 border-slate-300 rounded-xl text-sm font-medium focus:outline-none focus:border-sky-600"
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
                  className="px-5 py-2 rounded-xl text-sm font-bold bg-sky-700 hover:bg-sky-800 text-white disabled:opacity-50 cursor-pointer"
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
