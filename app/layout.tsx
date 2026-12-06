import type { Metadata } from "next";
import localFont from "next/font/local";
import { Toaster } from "sonner";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

const sans = localFont({
  src: [
    { path: "./fonts/PlusJakartaSans_400Regular.ttf", weight: "400" },
    { path: "./fonts/PlusJakartaSans_500Medium.ttf", weight: "500" },
    { path: "./fonts/PlusJakartaSans_600SemiBold.ttf", weight: "600" },
    { path: "./fonts/PlusJakartaSans_700Bold.ttf", weight: "700" },
    { path: "./fonts/PlusJakartaSans_800ExtraBold.ttf", weight: "800" },
  ],
  variable: "--font-sans",
  display: "swap",
});

const serif = localFont({
  src: [
    { path: "./fonts/Fraunces_500Medium.ttf", weight: "500" },
    { path: "./fonts/Fraunces_600SemiBold.ttf", weight: "600" },
  ],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Felhomes", template: "%s · Felhomes" },
  description: "Felhomes operations console and vendor portal",
  robots: { index: false, follow: false },
  icons: { icon: "/brand/mark.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body className="font-sans antialiased">
        <AuthProvider>
          {children}
          <Toaster position="top-right" richColors closeButton />
        </AuthProvider>
      </body>
    </html>
  );
}
