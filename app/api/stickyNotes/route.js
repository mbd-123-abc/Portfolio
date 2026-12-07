import { createHash, randomUUID } from "node:crypto";
import { kv } from "@vercel/kv";
import { NextResponse } from "next/server";

const NOTES_KEY = "stickyNotes:journal";
const NOTE_LOCK_SECONDS = 60 * 60;
const MAX_NOTE_LENGTH = 50;
const MAX_REQUEST_BYTES = 4096;
const MAX_NOTES_TO_RETURN = 23;

export const runtime = "nodejs";

function jsonResponse(body, status = 200, headers = {}) {
    return NextResponse.json(body, {
        status,
        headers: {
            "Cache-Control": "no-store",
            ...headers,
        },
    });
}

export async function GET() {
    try {
        const notes = await kv.lrange(NOTES_KEY, 0, MAX_NOTES_TO_RETURN - 1);
        return jsonResponse({ notes });
    } catch (error) {
        console.error("Failed to fetch sticky notes from Vercel KV.", error);
        return jsonResponse({ error: "Unable to load sticky notes right now." }, 500);
    }
}

export async function POST(request) {
    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (contentType !== "application/json") {
        return jsonResponse({ error: "Content-Type must be application/json." }, 415);
    }

    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) {
        return jsonResponse({ error: "Cross-origin requests are not allowed." }, 403);
    }

    if (request.headers.get("sec-fetch-site") === "cross-site") {
        return jsonResponse({ error: "Cross-origin requests are not allowed." }, 403);
    }

    const contentLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
        return jsonResponse({ error: "Request body is too large." }, 413);
    }

    let body;
    try {
        const rawBody = await request.text();
        if (new TextEncoder().encode(rawBody).byteLength > MAX_REQUEST_BYTES) {
            return jsonResponse({ error: "Request body is too large." }, 413);
        }
        body = JSON.parse(rawBody);
    } catch {
        return jsonResponse({ error: "Request body must be valid JSON." }, 400);
    }

    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.name !== "string") {
        return jsonResponse({ error: "The note must include a text name." }, 400);
    }

    const name = body.name.trim();
    if (name.length === 0) {
        return jsonResponse({ error: "The note cannot be empty." }, 400);
    }

    if (name.length > MAX_NOTE_LENGTH) {
        return jsonResponse({ error: `Notes must be ${MAX_NOTE_LENGTH} characters or fewer.` }, 400);
    }

    if (body.destination !== "journal") {
        return jsonResponse({ error: 'Destination must be "journal".' }, 400);
    }

    if (typeof body.deviceId !== "string" ||
        !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.deviceId)) {
        return jsonResponse({ error: "A valid device ID is required." }, 400);
    }

    const deviceIdHash = createHash("sha256").update(body.deviceId.toLowerCase()).digest("hex");
    const lockKey = `stickyNotes:rateLimit:${deviceIdHash}`;
    const note = {
        id: createHash("sha256")
            .update(`${deviceIdHash}:${Date.now()}:${randomUUID()}`)
            .digest("hex"),
        name,
        destination: "journal",
        createdAt: new Date().toISOString(),
    };

    let lockAcquired = false;
    try {
        const lockResult = await kv.set(lockKey, "1", {
            ex: NOTE_LOCK_SECONDS,
            nx: true,
        });

        if (lockResult !== "OK") {
            return jsonResponse(
                { error: "You can post one note per hour. Please try again later." },
                429,
                { "Retry-After": String(NOTE_LOCK_SECONDS) }
            );
        }
        lockAcquired = true;

        await kv.lpush(NOTES_KEY, note);
        return jsonResponse({ note }, 201);
    } catch (error) {
        if (lockAcquired) {
            try {
                await kv.del(lockKey);
            } catch (releaseError) {
                console.error("Failed to release sticky note rate-limit lock.", releaseError);
            }
        }

        console.error("Failed to save sticky note to Vercel KV.", error);
        return jsonResponse({ error: "Unable to save your note right now." }, 500);
    }
}