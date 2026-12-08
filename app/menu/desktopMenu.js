/*Mahika Bagri*/
/*August 15 2026*/

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { getMenuData, isSecretCode } from "./menuData";
import { isUnlocked, subscribe, unlock } from "../../lib/cats/catsState.js";

export default function DesktopMenu() {
  const [input, setInput] = useState("");
  const secretCodeCorrect = useSyncExternalStore(subscribe, isUnlocked, () => false);
  const menuData = getMenuData(secretCodeCorrect);
  const updateInput = (e) => {
    setInput(e.target.value);
  };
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
    <div className="relative w-screen h-screen">
      <img
        src="/Menu.png"
        alt="Portfolio Menu"
        className="w-full h-full object-contain"
      />
      
       <Link href="/cafe">
            <img
                src="/HomeButton.png"
                alt="Home Button"
                className="home-static"
            />
        </Link>

      <div className="absolute inset-0 flex flex-row gap-40 mt-30 ml-91">
        
        <div className="flex flex-col">
          {menuData.slice(0, 2).map((section, sectionIndex) => (
            <div key={sectionIndex} className="mb-2"> 
              <h1 className="menu-title">
                {section.title}
              </h1>
              <ul className="flex flex-col -mt-6">
                {section.items.map((item, itemIndex) => (
                  <li key={itemIndex} className="flex">
                    <h2 className="menu-subtitle">
                      {item}
                    </h2>
                    {section.descriptions && section.descriptions[itemIndex] && (
                      <p className="menu-description mt-1.5 ml-2">
                        {section.descriptions[itemIndex]}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

       <div className="flex flex-col -ml-30">
      {menuData.slice(2, 4).map((section, sectionIndex) => (
        <div key={sectionIndex} className="mb-2"> 
          <h1 className="menu-title">
            {section.title}
          </h1>
          <ul className="flex flex-col -mt-6">
            {section.items.map((item, itemIndex) => (
              <li key={itemIndex} className="flex">
              {section.link ? (
                  <Link href={section.link ? section.link[itemIndex] : "#"}>
                    <h2 className="menu-link">  
                      {item}
                    </h2>
                  </Link> 
                ) : (
                  <h2 className="menu-subtitle">  
                    {item}
                  </h2> 
                )
              }
                {section.descriptions && section.descriptions[itemIndex] && (
                    <p className="menu-description mt-1.5 ml-2 max-w-[190px]">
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
          id="newTodo"
          value={input}
          onChange={updateInput}
          onKeyDown={handleKeyDown}
        />
      )}
    </div>
      </div>
    </div>
  );
}