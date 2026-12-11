import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Central — Sua rotina em um só lugar",
  description: "Central pessoal de rotina, reuniões e coordenação.",
};

const themeScript = `(function(){try{var t=localStorage.getItem("central-rotina-theme");var d=t==="dark"||(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}})()`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>{children}</body>
    </html>
  );
}
