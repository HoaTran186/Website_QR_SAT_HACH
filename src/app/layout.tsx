import type { Metadata } from "next";
import "./globals.css";
import { ExamProvider } from "@/context/ExamContext";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "QR Thanh Toán Sát Hạch GPLX",
  description: "Tra cứu Số báo danh và quét mã QR thanh toán sát hạch GPLX từ Môn 2 đến Môn 4",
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
        <ExamProvider>
          <AppShell>{children}</AppShell>
        </ExamProvider>
      </body>
    </html>
  );
}
