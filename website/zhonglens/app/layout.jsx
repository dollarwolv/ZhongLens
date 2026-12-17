import { Bitter } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

const bitter = Bitter({
  subsets: ["latin"],
});

export const metadata = {
  title: "ZhongLens - use pop-up dictionaries anywhere!",
  description:
    "Look up Chinese words in videos, images and PDFs with ZhongLens, a pop-up dictionary for Chrome and Firefox.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="preload"
          as="video"
          href="/compressed_demo.mp4"
          type="video/mp4"
        />
      </head>
      <body className={`${bitter.className} antialiased`}>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
