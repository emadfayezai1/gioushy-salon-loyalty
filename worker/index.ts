import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    // A business's public card page lives at /c/<slug>. The page reads the slug
    // from the browser's address, so the server only has to hand that path to
    // the app instead of answering 404.
    const incoming = new URL(request.url);
    if (/^\/c\/[a-z0-9-]{1,40}\/?$/i.test(incoming.pathname) || /^\/staff\/?$/i.test(incoming.pathname) || /^\/(signup|login)\/?$/i.test(incoming.pathname) || /^\/app(\/.*)?$/i.test(incoming.pathname)) {
      incoming.pathname = "/";
      request = new Request(incoming.toString(), request);
    }
    // The app ships several times a day. A page with no cache header can be kept
    // by a phone and keep showing an old build after a deploy, so HTML is never
    // stored: every load asks the worker for the current one.
    const response = await runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
    const type = response.headers.get("content-type") || "";
    if (type.includes("text/html")) {
      const stamped = new Response(response.body, response);
      stamped.headers.set("Cache-Control", "no-store, must-revalidate");
      return stamped;
    }
    return response;
  },
};

export default worker;
