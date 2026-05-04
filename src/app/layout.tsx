import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://aurora-handmade.example"),
  title: {
    default: "Aurora Handmade — Украшения ручной работы",
    template: "%s | Aurora Handmade"
  },
  description:
    "Украшения ручной работы: серьги, кольца, браслеты и колье. Лимитированные коллекции, персональный заказ и доставка по России.",
  openGraph: {
    title: "Aurora Handmade",
    description:
      "Авторские украшения ручной работы из натуральных материалов.",
    type: "website",
    locale: "ru_RU",
    siteName: "Aurora Handmade"
  },
  alternates: {
    canonical: "/"
  }
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
