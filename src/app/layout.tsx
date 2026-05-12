import "./globals.css";
import type { Metadata, Viewport } from "next";
import { SnackbarProvider } from "@/components/Snackbar";

export const metadata: Metadata = {
  title: "Todos",
  description: "A simple, satisfying to-do app.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0b0d10",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <SnackbarProvider>{children}</SnackbarProvider>
      </body>
    </html>
  );
}
