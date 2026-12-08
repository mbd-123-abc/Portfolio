/*Mahika Bagri*/
/*October 25 2026*/

import Link from "next/link";
import GlowLink from "../components/GlowLink.js";

export default function DesktopCurrentread() {
    const current_read = process.env.NEXT_PUBLIC_CURRENT_READ
    const current_read_quote = process.env.NEXT_PUBLIC_CURRENT_READ_QUOTE
    return (

        <main>
            <div className="relative w-screen h-screen">
                <img
                    src="/currentReadBack.png"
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
                <GlowLink glowKey="currentread:book" href={current_read}  
                    className="absolute z-10"
                    style={{
                    top: "15%",
                    left: "15%",
                    width: "30%",
                    height: "65%"
                    }}
                />
                <div className="absolute inset-0 flex mt-30 ml-170 border-r-150 border-transparent text-[30px] whitespace-pre-line">
                    {current_read_quote}
                </div>
            </div>
        </main>
    )
}