import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import "./globals.css";

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ميثاق | MITHAQ — متابعة العبادات والمنافسة الإيمانية",
  description:
    "تطبيق ويب تقدمي لمتابعة العبادات اليومية والموسمية وتعزيز التنافس الإيجابي بين أفراد العائلة.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ميثاق",
  },
};

export const viewport: Viewport = {
  themeColor: "#1B4332",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${ibmPlexArabic.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans selection:bg-primary/15 selection:text-primary">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
