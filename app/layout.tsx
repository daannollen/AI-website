import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dictaphone Transcriber",
  description: "Transcribe iPhone Voice Memos and audio recordings using OpenAI Whisper",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}
