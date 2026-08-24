import type { Metadata } from "next";
import "./globals.css";
import Nav from "@/components/Nav";

export const metadata: Metadata = {
  title: "IdeaVault",
  description: "Capture freely. Organize automatically. Retrieve intelligently.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-neutral-50 text-neutral-900">
        <Nav />
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8">
          {children}
        </main>
        <footer className="text-center text-xs text-neutral-400 py-6">
          IdeaVault — capture freely, organize automatically, retrieve intelligently.
        </footer>
      </body>
    </html>
  );
}
