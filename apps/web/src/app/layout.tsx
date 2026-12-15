import type { Metadata } from "next";
import "./globals.css";
import AppLayout from "@/components/AppLayout";
import { AppProvider } from "@/context/AppContext";

export const metadata: Metadata = {
  title: "Gebere 360 | Farm management for Ethiopia",
  description: "Measure plots, check crop health, record expenses and market your harvest in English, Afaan Oromoo or Amharic.",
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
