import {env} from "cloudflare:workers";
import {member,currentPolicy} from "../loyalty/route";
import {googleSaveUrl, googleWalletReady} from "../../../lib/google-wallet.mjs";

export async function GET(request) {
  const headers = {"Cache-Control":"no-store", "Referrer-Policy":"no-referrer"};
  const holder = await member(request);
  if (!holder) return new Response(null, {status:401, headers});
  if (!googleWalletReady(env)) return new Response(null, {status:503, headers});
  const location = await googleSaveUrl(env, holder, new URL(request.url).origin, await currentPolicy());
  return new Response(null, {status:302, headers:{...headers, Location:location}});
}
