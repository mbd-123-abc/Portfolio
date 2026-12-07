/*Mahika Bagri*/
/*October 7 2026*/

"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import EMPTY_JOURNAL_NOTES from "./emptyJournalNotes";

export default function MobileJournal() {
    const [stickyNotes, setStickyNotes] = useState([]);
    const [input, setInput] = useState("");
    const [error, setError] = useState("");

    const getStickyNotes = useCallback(async () => {
        try {
            const res = await fetch("/api/stickyNotes", { cache: "no-store" });
            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || "Unable to load sticky notes.");
            }
            if (!Array.isArray(data.notes) ||
                data.notes.some((note) => !note || typeof note.id !== "string" || typeof note.name !== "string")) {
                throw new Error("The notes service returned an invalid response.");
            }

            // setStickyNotes(data.notes.length > 0 ? data.notes : EMPTY_JOURNAL_NOTES);
            setStickyNotes(data.notes);
            setError("");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to load sticky notes.");
        }
    }, []);

    useEffect(() => {
        getStickyNotes();
    }, [getStickyNotes]);

    const updateInput = (e) => {
        setInput(e.target.value);
    };

    const getDeviceId = () => {
        const storageKey = "journal_device_id";
        let deviceId = window.localStorage.getItem(storageKey);
        const isValidDeviceId =
            typeof deviceId === "string" &&
            /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(deviceId);

        if (!isValidDeviceId) {
            if (typeof window.crypto?.randomUUID === "function") {
                deviceId = window.crypto.randomUUID();
            } else {
                const bytes = new Uint8Array(16);
                window.crypto.getRandomValues(bytes);
                bytes[6] = (bytes[6] & 0x0f) | 0x40;
                bytes[8] = (bytes[8] & 0x3f) | 0x80;
                const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
                deviceId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
            }
            window.localStorage.setItem(storageKey, deviceId);
        }

        return deviceId;
    };

    const addStickyNote = async (e) => {
        e.preventDefault();
        if (input.trim() === "") {
            setError("Please enter a note.");
            return;
        }

        try {
            const res = await fetch("/api/stickyNotes", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    name: input,
                    destination: "journal",
                    deviceId: getDeviceId(),
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Unable to post your note.");
            }

            setInput("");
            setError("");
            await getStickyNotes();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Servers unreachable. Try again later.");
        }
    };

    const latestNotes = stickyNotes.slice(0, 23);
    const listedNotes = latestNotes.slice(0, 15);
    const pinnedNotes = latestNotes.slice(15, 23);

    return (
        <main className="min-h-screen px-4 py-6">
            <div className="mx-auto w-full max-w-md">
                <Link href="/cafe" className="mb-5 inline-block">
                    <img src="/HomeButton.png" alt="Back to cafe" width="56" />
                </Link>

                <section
                    aria-labelledby="journal-title"
                    className="rounded-2xl border border-[#d6b975] bg-[#fff4df] p-4 shadow-lg"
                >
                    <h1 id="journal-title" className="menu-title mb-3 text-center text-4xl">
                        Journal
                    </h1>
                    <form
                        className="flex items-center gap-2"
                        onSubmit={addStickyNote}
                    >
                        <input
                            className="input min-w-0 flex-1"
                            type="text"
                            placeholder="Leave a Note"
                            aria-label="Leave a note"
                            value={input}
                            onChange={updateInput}
                            maxLength={50}
                        />
                        <button type="submit" className="button shrink-0">
                            Post
                        </button>
                    </form>

                    {error && (
                        <p className="mt-3 text-center text-sm text-red-800" role="alert">
                            {error}
                        </p>
                    )}

                    <ol aria-label="Latest sticky notes" className="mt-5 list-none space-y-2 p-0">
                        {listedNotes.map((note) => (
                            <li
                                key={note.id}
                                className="rounded-lg border border-[#e7c89b] bg-[#fffaf0] px-3 py-2"
                                style={{
                                    fontFamily: "var(--font-permanentMarker)",
                                    overflowWrap: "anywhere",
                                }}
                            >
                                {note.name}
                            </li>
                        ))}
                    </ol>

                    {pinnedNotes.length > 0 && (
                        <ul
                            aria-label="More recent notes pinned to the board"
                            className="mt-5 grid list-none grid-cols-2 gap-3 p-0"
                        >
                            {pinnedNotes.map((note, index) => (
                                <li
                                    key={note.id}
                                    className="relative flex min-h-24 items-center justify-center rounded-sm border border-[#d6b975] bg-[#ffe8ad] px-2 py-4 text-center shadow-md"
                                    style={{
                                        fontFamily: "var(--font-permanentMarker)",
                                        overflowWrap: "anywhere",
                                        transform: `rotate(${[-2, 1.5, -1, 2][index % 4]}deg)`,
                                    }}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="absolute -top-3 left-1/2 -translate-x-1/2 text-xl"
                                    >
                                        {["🤍", "💗", "💚", "🤍"][index % 4]}
                                    </span>
                                    {note.name}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </main>
    );
}