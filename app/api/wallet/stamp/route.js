import {stampPng} from "../../../../lib/stamp-images.mjs";

// Public: Google fetches these when it draws a pass. The count comes from the
// member's own object, so there is nothing private in the image itself.
export async function GET(request) {
  const n = new URL(request.url).searchParams.get("n") || "0";
  return new Response(stampPng(n), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Length": String(stampPng(n).length)
    }
  });
}
