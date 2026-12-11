import { siteConfig } from "./pages.mjs";
import { runEdition } from "./pipeline.mjs";
import { createHandler } from "./router.mjs";
import { D1Store } from "./store.mjs";

export default {
  fetch(request, env) {
    return createHandler(new D1Store(env.DB), { site: siteConfig(env) }).fetch(request);
  },

  scheduled(_event, env, ctx) {
    ctx.waitUntil(runEdition({ store: new D1Store(env.DB) }));
  },
};
