import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { GoThrillEntrance } from "@/components/GoThrillEntrance";
import { GoThrillAssistant } from "@/components/GoThrillAssistant";
import { SiteFooter } from "@/components/SiteFooter";
import "./globals.css";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans"
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono"
});

export const metadata: Metadata = {
  title: "GoThrill — Book the bold stuff.",
  description: "Discover location-based outdoor adventures and book live sessions."
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="gothrill-document" data-scroll-behavior="smooth">
      <body className={`gothrill-theme ${sans.variable} ${mono.variable}`}>
        <Navbar />
        {children}
        <SiteFooter />
        <GoThrillEntrance />
        <GoThrillAssistant />
      </body>
    </html>
  );
}
