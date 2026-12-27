import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/lib/theme-context";
import { AuthProvider } from "@/lib/auth-context";
import { UIProvider } from "@/lib/ui-context";
import { Header } from "@/components/Header";
import { SideDrawer } from "@/components/SideDrawer";
import { Footer } from "@/components/Footer";
import { GlobalOverlays } from "@/components/GlobalOverlays";
import { PushPermissionPrompt } from "@/components/PushPermissionPrompt";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://www.businessally.in"),
  title: {
    default: "BusinessAlly — Business Discovery, Products & Services, Networking & Consulting",
    template: "%s | BusinessAlly",
  },
  description:
    "Discover verified Indian businesses, explore listed products and services, network with founders and executive co-founders, and book 1-on-1 specialist consultants.",
  openGraph: {
    title: "BusinessAlly — Business Discovery, Products & Services, Networking & Consulting",
    description:
      "India's platform for business discovery, product & service listings, peer networking, and 1-on-1 consulting.",
    url: "https://www.businessally.in",
    siteName: "BusinessAlly",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <ThemeProvider>
          <AuthProvider>
            <UIProvider>
              <Header />
              <SideDrawer />
              <main className="min-h-[calc(100vh-3.5rem)]">{children}</main>
              <Footer />
              <GlobalOverlays />
              <PushPermissionPrompt />
            </UIProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
