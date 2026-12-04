import type { Metadata } from "next";
import { Cormorant_Garamond, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { GoThrillEntrance } from "@/components/GoThrillEntrance";
import { GoThrillAssistant } from "@/components/GoThrillAssistant";
import "./globals.css";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-display"
});

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans"
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono"
});

export const metadata: Metadata = {
  title: "GoThrill — Book the bold stuff..",
  description: "Discover location-based outdoor adventures and book live sessions."
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="gothrill-document" data-scroll-behavior="smooth">
      <body className={`gothrill-theme ${display.variable} ${sans.variable} ${mono.variable}`}>
        <Navbar />
        {children}
        <GoThrillEntrance />
        <GoThrillAssistant />
      </body>
    </html>
  );
}
