/*Mahika Bagri*/
/*October 7 2026*/

"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import useStickyNotes from "./useStickyNotes";
import HeartPin from "./HeartPin";
import ScrollHint from "../components/ScrollHint.js";

/*
 * Layout assumption: the desktop percentages were tuned for a screen with the
 * same proportions as the artwork (1536x1024), so they are reused unchanged
 * relative to the image box. All sizes inside the box use container units
 * (cqh/cqw) so they scale with the image: 1cqh = 1% of the box height.
 * Desktop reference: 24.5px / 1024px ~ 2.4cqh, 17px ~ 1.7cqh, 30px pin ~ 3cqh.
 */
const LISTED_LEFT_PERCENT = 35;

export default function MobileJournal() {
    const { listedNotes, pinnedNotes, input, updateInput, error, addStickyNote } = useStickyNotes();
    const scrollerRef = useRef(null);

    // Start with the listed-notes column near the left edge of the screen.
    useEffect(() => {
        const el = scrollerRef.current;
        if (!el) return;
        const place = () => {
            el.scrollLeft = Math.max(0, (el.scrollWidth * LISTED_LEFT_PERCENT) / 100 - 12);
        };
        place();
        // Image may not have loaded yet; the box has a fixed aspect ratio so
        // scrollWidth is already correct, but re-apply after layout settles.
        const id = window.requestAnimationFrame(place);
        return () => window.cancelAnimationFrame(id);
    }, []);

    return (
        <main>
            <div
                style={{
                    position: "fixed",
                    top: 0,
                    left: 0,
                    right: 0,
                    zIndex: 50,
                    background: "#fff4df",
                    borderBottom: "1px solid #d6b975",
                    boxShadow: "0 2px 6px rgba(50, 30, 10, 0.25)",
                    padding: "calc(env(safe-area-inset-top, 0px) + 8px) 12px 8px",
                }}
            >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <Link href="/cafe" style={{ flexShrink: 0, display: "block" }}>
                        <img src="/HomeButton.png" alt="Back to cafe" style={{ width: "80px", height: "auto", display: "block" }} />
                    </Link>
                    <form onSubmit={addStickyNote} style={{ display: "flex", flex: 1, minWidth: 0, gap: "8px" }}>
                        <input
                            className="input"
                            style={{ flex: 1, minWidth: 0, width: "auto", fontSize: "16px" }}
                            type="text"
                            placeholder="Leave a Note"
                            aria-label="Leave a note"
                            value={input}
                            onChange={updateInput}
                            maxLength={50}
                        />
                        <button type="submit" className="button" style={{ width: "auto", flexShrink: 0, fontSize: "16px", padding: "0 14px" }}>
                            Post
                        </button>
                    </form>
                </div>
            </div>
            {error && (
                <div
                    role="alert"
                    className="errorMessage"
                    style={{
                        position: "fixed",
                        top: "calc(env(safe-area-inset-top, 0px) + 66px)",
                        left: 0,
                        right: 0,
                        zIndex: 49,
                        textAlign: "center",
                        padding: "4px 12px",
                        background: "rgba(255, 244, 223, 0.92)",
                    }}
                >
                    {error}
                </div>
            )}

            <ScrollHint
                hintKey="journal"
                targetRef={scrollerRef}
                axis="x"
                insetTop="calc(env(safe-area-inset-top, 0px) + 66px)"
            />
            <div
                ref={scrollerRef}
                style={{ height: "100dvh", overflowX: "auto", overflowY: "hidden" }}
            >
                <div
                    style={{
                        position: "relative",
                        height: "100dvh",
                        aspectRatio: "1536 / 1024",
                        containerType: "size",
                    }}
                >
                    <img
                        src="/JournalBack.png"
                        alt="Journal"
                        style={{ width: "100%", height: "100%", display: "block", maxWidth: "none" }}
                    />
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
                                    marginLeft: index === 0 ? "3cqw" : index >= 10 ? "8cqw" : 0,
                                    overflow: "hidden",
                                    fontSize: "2.4cqh",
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
                            gap: "1cqh",
                            listStyle: "none",
                            padding: "1.2cqh 0.5cqw 0.8cqh",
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
                                    padding: "1.2cqh 0.5cqw 0.6cqh",
                                    backgroundColor: "#ffe8ad",
                                    border: "1px solid #d6b975",
                                    borderRadius: "3px",
                                    boxShadow: "2px 3px 6px rgba(50, 30, 10, 0.3)",
                                    fontFamily: "var(--font-permanentMarker)",
                                    fontSize: "1.7cqh",
                                    fontWeight: 600,
                                    lineHeight: 1.05,
                                    textAlign: "center",
                                    overflowWrap: "anywhere",
                                    transform: `rotate(${[-2, 1.5, -1, 2][index % 4]}deg)`,
                                }}
                            >
                                <HeartPin index={index} size="3cqh" top="-1.1cqh" />
                                {note.name}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </main>
    );
}
