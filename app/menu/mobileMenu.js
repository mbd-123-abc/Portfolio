/*Mahika Bagri*/
/*August 10 2026*/

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import ScrollHint from "../components/ScrollHint.js";
import { getMenuData, isSecretCode } from "./menuData";
import { isUnlocked, subscribe, unlock } from "../../lib/cats/catsState.js";

/* Inner cream area of MenuMobile.png (365x675), measured from pixels:
   x 48..318, y 60..500 (clear of the vines, top garland and bottom lotuses). */
const FRAME = {
  left: `${(48 / 365) * 100}%`,
  top: `${(60 / 675) * 100}%`,
  width: `${(270 / 365) * 100}%`,
  height: `${(440 / 675) * 100}%`,
};

const titleStyle = { fontSize: "26px", lineHeight: 1.1, marginTop: "12px" };
const itemStyle = { fontSize: "18px", lineHeight: 1.2 };
const descStyle = { fontSize: "14px", lineHeight: 1.2, marginBottom: "4px" };

export default function MobileMenu() {
  const scrollerRef = useRef(null);
  const [input, setInput] = useState("");
  const secretCodeCorrect = useSyncExternalStore(subscribe, isUnlocked, () => false);
  const menuData = getMenuData(secretCodeCorrect);

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      if (isSecretCode(input)) {
        unlock();
      } else {
        setInput("");
      }
    }
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, overflow: "hidden" }}
    >
      {/* Stretched (fill) so the percentage-placed scroll area always lines up
          with the artwork and the whole frame stays visible on any phone. */}
      <img
        src="/MenuMobile.png"
        alt="Portfolio Menu"
        style={{
          position: "absolute",
          inset: 0,
          width: "100vw",
          height: "100dvh",
          objectFit: "fill",
        }}
      />

      <Link href="/cafe">
        <img
          src="/HomeButton.png"
          alt="Home Button"
          style={{
            position: "fixed",
            top: "6px",
            left: "6px",
            width: "80px",
            height: "auto",
            zIndex: 20,
          }}
        />
      </Link>

      <div
        ref={scrollerRef}
        className="no-scrollbar"
        style={{
          position: "absolute",
          ...FRAME,
          overflowY: "auto",
          overflowX: "hidden",
          overscrollBehavior: "contain",
          padding: "4px 8px 16px",
          boxSizing: "border-box",
          zIndex: 10,
        }}
      >
        {menuData.map((section, sectionIndex) => (
          <div key={sectionIndex}>
            <h1 className="menu-title" style={titleStyle}>
              {section.title}
            </h1>
            <ul>
              {section.items.map((item, itemIndex) => (
                <li key={itemIndex}>
                  {section.link ? (
                    <Link href={section.link[itemIndex]}>
                      <h2 className="menu-link" style={itemStyle}>
                        {item}
                      </h2>
                    </Link>
                  ) : (
                    <h2 className="menu-subtitle" style={itemStyle}>
                      {item}
                    </h2>
                  )}
                  {section.descriptions && section.descriptions[itemIndex] && (
                    <p className="menu-description" style={descStyle}>
                      {section.descriptions[itemIndex]}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}

        {secretCodeCorrect ? null : (
          <input
            className="input"
            type="text"
            placeholder="Find the Secret Code"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            style={{ marginTop: "12px" }}
          />
        )}
      </div>
      <div
        style={{ position: "absolute", ...FRAME, zIndex: 11, pointerEvents: "none" }}
      >
        <ScrollHint
          hintKey="menu"
          sides={["down"]}
          targetRef={scrollerRef}
          axis="y"
          placement="absolute"
          color="#5a4636"
          backdrop="rgba(255,244,223,0.85)"
          shadow="none"
        />
      </div>
    </div>
  );
}
