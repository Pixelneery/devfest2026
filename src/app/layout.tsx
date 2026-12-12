import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sekos | Catatan perbaikan kos",
  description: "Laporkan kerusakan fasilitas kos, ikuti tindak lanjut, dan rawat kenyamanan bersama. Mode demo Sekos.",
};

export const viewport: Viewport = {
  themeColor: "#f7f7f2",
  colorScheme: "light",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
