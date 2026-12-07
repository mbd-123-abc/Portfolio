/*Mahika Bagri*/
/*August 10 2026*/

import Link from "next/link";

export default function DesktopEntry() {
  return (
    <div style={{ width: "100vw", height: "100vh" }}>
     <img
        src="/PortfolioEntry.png"
        alt="Portfolio Entrance"
        className="w-full h-full object-contain"
        priority
      />
      <Link href="/cafe"  
      className="absolute z-10"
      style={{
        top: "46%",
        left: "48%",
        width: "5%",
        height: "8%",
      }}
    />
    <Link href="/dailygrind"  
      className="absolute z-10"
      style={{
        top: "65%",
        left: "15%",
        width: "9%",
        height: "27%",
      }}
    />
    </div>
  );
}
