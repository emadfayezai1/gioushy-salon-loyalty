import {env} from "cloudflare:workers";
import {member} from "../loyalty/route";
import {resolveProgram} from "../../../lib/program.mjs";
import {policyFromProgram} from "../../../lib/policy.mjs";
import {googleSaveUrl, googleWalletReady} from "../../../lib/google-wallet.mjs";

export async function GET(request) {
  const headers = {"Cache-Control":"no-store", "Referrer-Policy":"no-referrer"};
  const holder = await member(request);
  if (!holder) return new Response(null, {status:401, headers});
  if (!googleWalletReady(env)) return new Response(null, {status:503, headers});
  const program = await resolveProgram(env, new URL(request.url).searchParams.get("program"));
  const location = await googleSaveUrl(env, holder, new URL(request.url).origin, policyFromProgram(program), program);
  return new Response(null, {status:302, headers:{...headers, Location:location}});
}
