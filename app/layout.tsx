import type { Metadata } from "next";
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
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "Setly — Tập đều. Mạnh hơn mỗi ngày.",
  description: "Theo dõi buổi tập, từng hiệp và duy trì streak mỗi ngày.",
  openGraph: {
    title: "SETLY",
    description: "Tập đều. Mạnh hơn mỗi ngày.",
    type: "website",
    images: [{ url: "/og.png", width: 1536, height: 1024, alt: "SETLY — Tập đều. Mạnh hơn mỗi ngày." }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SETLY",
    description: "Tập đều. Mạnh hơn mỗi ngày.",
    images: ["/og.png"],
  },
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
