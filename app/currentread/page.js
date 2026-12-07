/*Mahika Bagri*/
/*October 25 2026*/

"use client";
import { useState, useEffect } from "react";
import DesktopCurrentread from "./desktopCurrentread";
import MobileCurrentread from "./mobileCurrentread";

export default function Page() {
  const [isMobile, setIsMobile] = useState(true);

  useEffect(() => {
    const checkSize = () => setIsMobile(window.innerWidth < 768);
    
    checkSize(); 
    window.addEventListener("resize", checkSize);
    return () => window.removeEventListener("resize", checkSize);
  }, []);

  return isMobile ? <MobileCurrentread /> : <DesktopCurrentread />;
}