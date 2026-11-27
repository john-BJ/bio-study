import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "知微生物 · 高中生物刷题",
  description: "高中生物概念与实验刷题学习网站：逐题作答、即时解析、错题本与复习调度。",
  applicationName: "知微生物",
  authors: [{ name: "知微生物" }],
  keywords: ["高中生物", "刷题", "错题本", "复习", "概念卡"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F6F4EC",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
