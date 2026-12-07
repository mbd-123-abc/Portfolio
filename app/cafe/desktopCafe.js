/*Mahika Bagri*/
/*August 15 2026*/

import Link from "next/link";
import {useState} from "react";

export default function DesktopCafe() {

  const [secretCodeVisibility, setSecretCodeVisibility] = useState(false)

  return (
    <div style={{ width: "100vw", height: "100vh" }}>
      <img
        src="/Cafe.png"
        alt="Cafe Projects"
        className="w-full h-full object-contain"
      />

      <Link href="/coding"  
        className="absolute z-10"
        style={{
        top: "30%",
        left: "54%",
        width: "10%",
        height: "13%"
        }}
      />
      <Link href="/writing"  
        className="absolute z-10"
        style={{
        top: "16%",
        left: "13%",
        width: "5%",
        height: "12%"
        }}
      />
      <Link href="/contact"  
        className="absolute z-10"
        style={{
        top: "73%",
        left: "82%",
        width: "6%",
        height: "5%"
        }}
      />
      <Link href="/menu"  
        className="absolute z-10"
        style={{
        top: "44%",
        left: "76%",
        width: "9%",
        height: "4%"
        }}
      />
    <Link href="/currentread"
        className="absolute z-10"
        style={{
        top: "60%",
        left: "37%",
        width: "6%",
        height: "6%"
        }}
      />
      <Link href="/journal"  
        className="absolute z-10"
        style={{
        top: "60%",
        left: "27%",
        width: "6%",
        height: "6%"
        }}
      />
      <button 
        className="absolute z-10"
        style={{
        top: "25%",
        left: "68%",
        width: "1%",
        height: "2%",
        cursor: "pointer",        
      }}
      onClick={() => setSecretCodeVisibility(!secretCodeVisibility)}
      > 
        {secretCodeVisibility ?
          <div className="speech-bubble mt-28 ml-28">
            3SPR3SS0
          </div>: 
          ""
        }
      </button>
    </div>
  );
}
