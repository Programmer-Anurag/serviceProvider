import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Request Intake & Ops Console",
  description:
    "Submit a home service request and manage operations from a protected staff console.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
