import {stampPng} from "../../../../lib/stamp-images.mjs";

// Public: Google fetches these when it draws a pass. The URL carries the
// member's own count and the card's goal, so the row always matches the card.
export async function GET(request) {
  const url = new URL(request.url);
  const bytes = stampPng(url.searchParams.get("n"), url.searchParams.get("of"));
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Length": String(bytes.length)
    }
  });
}
