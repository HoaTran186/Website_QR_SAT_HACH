import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { ExamProvider } from "@/context/ExamContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "QR Sát Hạch GPLX — Trung Tâm Sông Tiền",
  description:
    "Hệ thống tra cứu Số báo danh và quét mã QR thanh toán sát hạch GPLX — Trung tâm Đào tạo & Sát hạch Lái xe Sông Tiền",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="bg-slate-100 text-slate-900 antialiased min-h-screen"
      >
        <AuthProvider>
          <ExamProvider>
            <AppShell>{children}</AppShell>
          </ExamProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
