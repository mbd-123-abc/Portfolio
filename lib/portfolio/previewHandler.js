const ID_PATTERN = /^[A-Za-z0-9_-]{10,100}$/;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);

function notFound() {
  return new Response("Not found", {
    status: 404,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * Serves a stored Drive preview image. Only ids of finished Drive items that
 * are in the current snapshot's `fresh` list are served, so WIP docs never are.
 */
export function createPreviewHandler({ readSnapshot, readPreview }) {
  return async function GET(_request, context) {
    try {
      const params = await context?.params;
      const id = params?.id;
      if (typeof id !== "string" || !ID_PATTERN.test(id)) return notFound();
      const snapshot = await readSnapshot();
      const fresh = Array.isArray(snapshot?.fresh) ? snapshot.fresh : [];
      const listed = fresh.some(
        (item) =>
          item &&
          item.id === `drive:${id}` &&
          item.source === "drive" &&
          item.status === "finished",
      );
      if (!listed) return notFound();
      const preview = await readPreview(id);
      if (
        !preview ||
        typeof preview.base64 !== "string" ||
        !IMAGE_TYPES.has(preview.contentType)
      ) {
        return notFound();
      }
      return new Response(Buffer.from(preview.base64, "base64"), {
        status: 200,
        headers: {
          "Content-Type": preview.contentType,
          "Cache-Control": "public, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return notFound();
    }
  };
}
