/*Mahika Bagri*/
/*October 25 2026*/

"use client";

import Link from "next/link";
import useStickyNotes from "./useStickyNotes";
import HeartPin from "./HeartPin";

export default function DesktopJournal() {
    const { listedNotes, pinnedNotes, input, updateInput, error, addStickyNote } = useStickyNotes();

    return (
        <main>
            <div className="relative w-screen h-screen">
                <img
                    src="/JournalBack.png"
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
                <div className="absolute inset-0 center" style={{ padding: "5%", width: "80%", margin: "0 auto" }}>
                    <div className="button-row">
                        <input
                            className="input"
                            type="text"
                            placeholder="Leave a Note"
                            id="newStickyNote"
                            value={input}
                            onChange={updateInput}
                            maxLength={50}
                        />
                        <button onClick={addStickyNote} className="button">
                            <div>Post</div>
                        </button>
                        {error && (
                            <div className="errorMessage" role="alert">
                                {error}
                            </div>
                        )}
                    </div>
                </div>
                <ul
                    aria-label="Latest sticky notes"
                    style={{
                        position: "absolute",
                        top: "26%",
                        left: "22%",
                        width: "30%",
                        height: "56%",
                        listStyle: "none",
                        padding: 0,
                        margin: 0,
                    }}
                >
                    {listedNotes.map((note, index) => (
                        <li
                            key={note.id}
                            className="menu-title"
                            style={{
                                height: "7%",
                                marginLeft: index === 0 ? "3vw" : index >= 10 ? "8vw" : 0,
                                overflow: "hidden",
                                fontSize: "24.5px",
                                fontWeight: 400,
                                lineHeight: 1.1,
                                whiteSpace: "nowrap",
                                textOverflow: "ellipsis",
                            }}
                        >
                            {note.name}
                        </li>
                    ))}
                </ul>
                <ul
                    aria-label="More recent sticky notes, pinned to the board"
                    style={{
                        position: "absolute",
                        top: "25%",
                        left: "52.5%",
                        width: "30%",
                        height: "58%",
                        display: "grid",
                        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                        gridTemplateRows: "repeat(4, minmax(0, 1fr))",
                        gap: "10px",
                        listStyle: "none",
                        padding: "12px 8px 8px",
                        margin: 0,
                    }}
                >
                    {pinnedNotes.map((note, index) => (
                        <li
                            key={note.id}
                            className="menu-subtitle"
                            style={{
                                position: "relative",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                minWidth: 0,
                                padding: "12px 8px 6px",
                                backgroundColor: "#ffe8ad",
                                border: "1px solid #d6b975",
                                borderRadius: "3px",
                                boxShadow: "2px 3px 6px rgba(50, 30, 10, 0.3)",
                                fontFamily: "var(--font-permanentMarker)",
                                fontSize: "17px",
                                fontWeight: 600,
                                lineHeight: 1.05,
                                textAlign: "center",
                                overflowWrap: "anywhere",
                                transform: `rotate(${[-2, 1.5, -1, 2][index % 4]}deg)`,
                            }}
                        >
                            <HeartPin index={index} />
                            {note.name}
                        </li>
                    ))}
                </ul>
            </div>
        </main>
    );
}