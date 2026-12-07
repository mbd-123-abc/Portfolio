/*Mahika Bagri*/
/*August 15 2026*/

import Link from "next/link";
import {useState} from "react";

export default function DesktopMenu() {
  const [input, setInput] = useState("");
  const [secretCodeCorrect, setSecretCodeCorrect] = useState(false)
  const menuData = [
      {
        title: "Barista's Special",
        items: [
          "From the Heart",
          "The Journey",
          "The House Blend",
          "The Barista’s Choice",
        ],
        descriptions: [
          " - Feminism, Climate Change, Misinformation",
          " - From imagining things to building them",
          " - Perceptive, Innovative, Ambitious",
          " - Curiousity, Creativity, Persistence",
        ],
      },
      {
        title: "Behind the Counter",
        items: [
          "The HomeBrew",
          "The Author's Latte",
          "The Best Kept Secret",
        ],
        descriptions: [
          " - C, Python, Java, (Java/Type)Script, CSS",
          " - Blogs, Poetry, Short Stories, Fiction",
          " - Ask for a peek at my artwork",
        ],
      },
      {
        title: "The Archive",
        items: [
          "Résumé Roll",
          "LinkeDanish",
          "GitRhubarb Pie",
          "Mail-a-Madeleine",
          "Chocolate Insta-Graham",
        ],
        link: [
          `https://docs.google.com/document/d/1wcgWF20N6piK_-kfuOJ__5C7jc_VhrcOkwHUmLa8Jo0/edit?usp=sharing`,
          `https://www.linkedin.com/in/mahika-bagri`,
          `https://github.com/mbd-123-abc`,
          `mailto:mahika13.3@gmail.com`,
          `https://instagram.com/mbd_123_abc/`,
        ]
      },
      {
        title: "Secret Menu",
        items:
        // TODO
          secretCodeCorrect ? [""] : ["Not everything is on the menu*"]
        ,
        descriptions: 
         secretCodeCorrect ? [""]:[""]
        ,
      },
    ];
  const updateInput = (e) => {
    setInput(e.target.value);
  };
  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      if (input.toLowerCase() === "3spr3ss0") {
        setSecretCodeCorrect(true) 
      } else {
        setSecretCodeCorrect(false)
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