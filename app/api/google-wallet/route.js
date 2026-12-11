import {env} from "cloudflare:workers";
import {member} from "../loyalty/route";
import {resolveProgram} from "../../../lib/program.mjs";
import {policyFromProgram} from "../../../lib/policy.mjs";
import {googleSaveUrl, googleWalletReady, syncGoogleCard} from "../../../lib/google-wallet.mjs";

export async function GET(request) {
  const headers = {"Cache-Control":"no-store", "Referrer-Policy":"no-referrer"};
  const holder = await member(request);
  if (!holder) return new Response(null, {status:401, headers});
  if (!googleWalletReady(env)) return new Response(null, {status:503, headers});
  const program = await resolveProgram(env, new URL(request.url).searchParams.get("program"));
  const policy = policyFromProgram(program);
  // Write the object before handing over the save link: a save link alone does
  // not rewrite an object the member already has in their wallet.
  await syncGoogleCard(env, holder, policy, program).catch(() => {});
  const location = await googleSaveUrl(env, holder, new URL(request.url).origin, policy, program);
  return new Response(null, {status:302, headers:{...headers, Location:location}});
}
