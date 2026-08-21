import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://setly-workout.dvns117015.chatgpt.site"),
  title: "Setly — Kỷ luật tạo nên sức mạnh",
  description: "Theo dõi buổi tập, phục hồi, tăng rep và xây dựng chuỗi kỷ luật mỗi ngày.",
  openGraph: {
    title: "SETLY",
    description: "KỶ LUẬT TẠO NÊN SỨC MẠNH",
    type: "website",
    url: "https://setly-workout.dvns117015.chatgpt.site",
    images: [{ url: "/og.png", width: 1731, height: 909, alt: "SETLY — Kỷ luật tạo nên sức mạnh" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SETLY",
    description: "KỶ LUẬT TẠO NÊN SỨC MẠNH",
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090c0c",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
