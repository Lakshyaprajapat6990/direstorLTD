import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Analytics } from "@/components/consent/Analytics";
import { MethodOverride } from "@/components/http/MethodOverride";
import { TextProvider } from "@/components/text/TextProvider";
import { getTextOverrides } from "@/lib/text/store";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Absolute base for the social-preview (Open Graph / Twitter) image URLs, from configuration: set APP_BASE_URL (or NEXTAUTH_URL) to the
// real HTTPS address BEFORE building, otherwise previews would point at the wrong host. The icon, apple-icon and the 1200x630 preview
// images are the files in this folder (icon.png, favicon.ico, apple-icon.png, opengraph-image.png, twitter-image.png).
function metadataBase(): URL | undefined {
  try {
    const raw = process.env.APP_BASE_URL || process.env.NEXTAUTH_URL;
    return raw ? new URL(raw) : undefined;
  } catch {
    return undefined;
  }
}

const TITLE = "Director.Ltd UK Company Data Information and Solutions, Updated Daily";
const DESCRIPTION = "Search, filter and monitor Companies House company data. Build custom reports, track leads and manage follow-ups in one platform.";

export const metadata: Metadata = {
  metadataBase: metadataBase(),
  title: {
    default: TITLE,
    template: "%s â€” DIRECTOR.LTD",
  },
  description: DESCRIPTION,
  openGraph: { type: "website", siteName: "DIRECTOR.LTD", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The CMS replacements for the site's fixed wording, available to every page (built-in text when there are none).
  const overrides = await getTextOverrides();
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-slate-900"><TextProvider overrides={overrides}>{children}</TextProvider><Analytics /><MethodOverride /></body>
    </html>
  );
}
