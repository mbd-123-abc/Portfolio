/*Mahika Bagri*/
/*August 15 2026*/

export const SECRET_CODE = "3spr3ss0";

export function isSecretCode(input) {
  return input.toLowerCase() === SECRET_CODE;
}

export function getMenuData(secretCodeCorrect) {
  return [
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
      ],
    },
    {
      title: "Secret Menu",
      items: secretCodeCorrect ? ["✨Cats Unlocked✨"] : ["Not everything is on the menu*"],
      descriptions: [""],
    },
  ];
}
