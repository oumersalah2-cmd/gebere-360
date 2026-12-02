import type { Metadata } from "next";
import "./globals.css";
import AppLayout from "@/components/AppLayout";
import { AppProvider } from "@/context/AppContext";

export const metadata: Metadata = {
  title: "Gebere 360 — Agricultural Technology Platform",
  description: "Know Your Farm. Control Your Costs. Grow Your Profits. Integrated AgriTech platform for Oromia and Ethiopia.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-[#F5F0E8] text-[#1A1A2E] antialiased selection:bg-[#2D6A4F] selection:text-white">
        <AppProvider>
          <AppLayout>{children}</AppLayout>
        </AppProvider>
      </body>
    </html>
  );
}
