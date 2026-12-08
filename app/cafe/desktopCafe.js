/*Mahika Bagri*/
/*August 15 2026*/

import Link from "next/link";
import GlowLink from "../components/GlowLink.js";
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

      <GlowLink glowKey="cafe:coding" href="/coding" className="absolute z-10"
        style={{
        top: "30%",
        left: "54%",
        width: "10%",
        height: "13%"
        }}
      />
      <GlowLink glowKey="cafe:writing" href="/writing" className="absolute z-10"
        style={{
        top: "15%",
        left: "12%",
        width: "7%",
        height: "15%"
        }}
      />
      <GlowLink glowKey="cafe:contact" href="/contact" className="absolute z-10"
        style={{
        top: "72%",
        left: "82.5%",
        width: "7%",
        height: "9%"
        }}
      />
      <GlowLink glowKey="cafe:menu" href="/menu" className="absolute z-10"
        style={{
        top: "44%",
        left: "76%",
        width: "7%",
        height: "4%"
        }}
      />
    <GlowLink glowKey="cafe:currentread" href="/currentread" className="absolute z-10"
        style={{
        top: "60%",
        left: "37.5%",
        width: "6.5%",
        height: "6%"
        }}
      />
      <GlowLink glowKey="cafe:journal" href="/journal" className="absolute z-10"
        style={{
        top: "61%",
        left: "27%",
        width: "7%",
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
