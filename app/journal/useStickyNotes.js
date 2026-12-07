"use client";

import { useCallback, useEffect, useState } from "react";

export const PIN_COLORS = [
    ["#fffdf2", "#f5f0d8", "#d8d2b8"],
    ["#ffe0eb", "#f58db2", "#c94f7c"],
    ["#e7f8d8", "#a8d978", "#6d9c45"],
    ["#fff8f5", "#f2d7df", "#d99bad"],
    ["#f9d9e8", "#e978a6", "#ad456d"],
    ["#edf8df", "#c4e89a", "#7da84d"],
    ["#fffef8", "#ecebdc", "#c9c9b6"],
    ["#f8e2ec", "#e9a5bf", "#b85d80"],
];

async function fetchNotes() {
    const res = await fetch("/api/stickyNotes", { cache: "no-store" });
    const data = await res.json();

    if (!res.ok) {
        throw new Error(data.error || "Unable to load sticky notes.");
    }
    if (!Array.isArray(data.notes) ||
        data.notes.some((note) => !note || typeof note.id !== "string" || typeof note.name !== "string")) {
        throw new Error("The notes service returned an invalid response.");
    }
    return data.notes;
}

function getDeviceId() {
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
}

export default function useStickyNotes() {
    const [stickyNotes, setStickyNotes] = useState([]);
    const [input, setInput] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        let ignore = false;
        (async () => {
            try {
                const notes = await fetchNotes();
                if (ignore) return;
                setStickyNotes(notes);
                setError("");
            } catch (err) {
                if (ignore) return;
                setError(err instanceof Error ? err.message : "Unable to load sticky notes.");
            }
        })();
        return () => {
            ignore = true;
        };
    }, []);

    const reload = useCallback(async () => {
        try {
            setStickyNotes(await fetchNotes());
            setError("");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Unable to load sticky notes.");
        }
    }, []);

    const updateInput = (e) => {
        setInput(e.target.value);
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
            await reload();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Servers unreachable. Try again later.");
        }
    };

    const latestNotes = stickyNotes.slice(0, 23);
    const listedNotes = latestNotes.slice(0, 15);
    const pinnedNotes = latestNotes.slice(15, 23);

    return { listedNotes, pinnedNotes, input, setInput, updateInput, error, addStickyNote };
}
