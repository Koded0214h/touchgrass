import type { Metadata, Viewport } from "next";
import { Itim } from "next/font/google";
import { TravelProvider } from "@/components/travel";
import "./globals.css";

const itim = Itim({ weight: "400", subsets: ["latin"], variable: "--font-itim" });

const title = "Touch Grass";
const description = "Your AI needs a break. So do you. Four little worlds to wait in while your tokens reset.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://touchgrass.dev"),
  title: { default: `${title} | Your AI needs a break. So do you.`, template: `%s | ${title}` },
  description,
  openGraph: { title, description, type: "website", siteName: title },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#9fd3cf", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={itim.variable}>
      <body>
        <TravelProvider>{children}</TravelProvider>
      </body>
    </html>
  );
}
