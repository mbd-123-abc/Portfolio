/*Mahika Bagri*/
/*December 23 2025*/

import { Permanent_Marker } from "next/font/google"; 
import { Nunito } from "next/font/google"; 
import { Bebas_Neue } from "next/font/google"; 
import { Lovers_Quarrel } from "next/font/google"; 
import { Tangerine } from "next/font/google"; 
import "./globals.css";
import Footer from "./components/Footer";
import CatsGate from "./components/CatsGate";
import { Analytics } from '@vercel/analytics/react';

const permanentMarker = Permanent_Marker({
  weight: '400',
  subsets: ["latin"],
  variable: "--font-permanentMarker",
});
 
const tangerine = Tangerine({
  weight: '400',
  subsets: ["latin"],
  variable: "--font-tangerine",
});

const nunito = Nunito({
  weight: '400',
  subsets: ["latin"],
  variable: "--font-nunito",
});

const bebasNeue = Bebas_Neue({
  weight: '400',
  subsets: ["latin"],
  variable: "--font-bebasNeue",
});

const loversQuarrel = Lovers_Quarrel({
  weight: '400',
  subsets: ["latin"],
  variable: "--font-loversQuarrel",
});

export const metadata = {
  title: "My Website",
  description: "Welcome to my website!",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={`${permanentMarker.className} ${permanentMarker.variable} ${tangerine.variable} ${loversQuarrel.variable} ${nunito.variable} antialiased`}>
        {children}
        <Footer />
        <CatsGate />
        <Analytics />
      </body>
    </html>
  );
}
