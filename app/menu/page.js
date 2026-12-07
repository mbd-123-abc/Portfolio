/*Mahika Bagri*/
/*August 10 2026*/

/*Mahika Bagri*/
/*August 1 2026*/   

"use client";
import { useState, useEffect } from "react";
import DesktopMenu from "./desktopMenu";
import MobileMenu  from "./mobileMenu";

export default function Page() {
  const [isMobile, setIsMobile] = useState(true);

  useEffect(() => {
    const checkSize = () => setIsMobile(window.innerWidth < 768);
    
    checkSize(); 
    window.addEventListener("resize", checkSize);
    return () => window.removeEventListener("resize", checkSize);
  }, []);

  return isMobile ? <MobileMenu /> : <DesktopMenu />;
}