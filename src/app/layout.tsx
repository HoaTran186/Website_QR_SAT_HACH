import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { ExamProvider } from "@/context/ExamContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "QR Sát Hạch GPLX — Trung Tâm Sông Tiền",
  description:
    "Hệ thống tra cứu Số báo danh và quét mã QR thanh toán sát hạch GPLX — Trung tâm Đào tạo & Sát hạch Lái xe Sông Tiền",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "QR Sông Tiền",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b2f5e",
  width: "device-width",
  initialScale: 1,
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
        className="text-slate-900 antialiased min-h-screen"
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
