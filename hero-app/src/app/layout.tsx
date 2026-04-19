import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import ClientInitializer from "@/components/ClientInitializer";
import AppContent from "@/components/AppContent";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

/**
 * Root layout for the application
 * This is a server component, so it should avoid any client-side code
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full w-full overflow-x-hidden">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <style>{`
          body {
            background: #000000;
            min-height: 100vh;
            width: 100%;
          }
          
          body::before {
            content: "";
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: radial-gradient(circle at 50% 50%, #0c0c0c 0%, #000000 100%);
            z-index: -1;
          }
        `}</style>
      </head>
      <body className={`${inter.variable} font-sans antialiased min-h-full w-full text-white overflow-x-hidden`}>
        <div className="fixed inset-0 bg-black z-[-10]"></div>
        <div className="fixed inset-0 bg-gradient-to-b from-black via-black to-gray-950 z-[-5]"></div>
        <div className="fixed inset-0 pointer-events-none z-[-1]">
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_30%_30%,rgba(255,192,0,0.15),transparent_60%)]"></div>
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_70%_70%,rgba(255,192,0,0.1),transparent_40%)]"></div>
        </div>
        
        <AuthProvider>
          <ClientInitializer />
          <AppContent>{children}</AppContent>
        </AuthProvider>
      </body>
    </html>
  );
}
