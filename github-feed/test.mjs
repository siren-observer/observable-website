import { Miniflare } from "miniflare";
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const repo = "8iops/agent-gitops",
  key = "test-only",
  base = "https://example.com/v1/" + repo;
let calls = 0;
const mf = new Miniflare({
  modules: true,
  script: readFileSync(new URL("worker.mjs", import.meta.url), "utf8"),
  compatibilityDate: "2026-06-12",
  durableObjects: { FEED: { className: "ProductFeed", useSQLite: true } },
  bindings: { HOOKS: JSON.stringify({ [repo]: key }) },
  outboundService: async (req) => {
    calls++;
    if (req.headers.get("if-none-match"))
      return new Response(null, { status: 304 });
    return Response.json(
      [{ title: "ok", body: "- [ ] test", labels: [] }, { pull_request: {} }],
      { headers: { etag: '"one"' } },
    );
  },
});
try {
  const hook = async (event, secret, priv = false) => {
    const body = JSON.stringify({
      repository: {
        id: 1435935941,
        full_name: repo,
        private: priv,
        visibility: priv ? "private" : "public",
      },
    });
    return mf.dispatchFetch("https://example.com/hook", {
      method: "POST",
      body,
      headers: {
        "x-github-event": event,
        "x-hub-signature-256":
          "sha256=" + createHmac("sha256", secret).update(body).digest("hex"),
      },
    });
  };
  const get = () => mf.dispatchFetch(base + "/issues");
  assert.equal((await mf.dispatchFetch(base + "/arbitrary")).status, 404);
  const rs = await Promise.all(Array.from({ length: 20 }, get));
  assert.equal(rs[0].status, 200);
  assert.equal(calls, 1);
  assert.equal((await rs[0].json())[0].tasks[0].title, "test");
  assert.equal(
    (
      await mf.dispatchFetch(base + "/issues", {
        headers: { "if-none-match": rs[0].headers.get("etag") },
      })
    ).status,
    304,
  );
  assert.equal((await hook("issues", "wrong")).status, 401);
  assert.equal((await hook("issues", key)).status, 200);
  assert.equal((await (await hook("issues", key)).json()).duplicate, true);
  const changes = await mf.dispatchFetch(base + "/changes");
  const revisions = Object.fromEntries(await changes.json());
  assert.ok(revisions.issues);
  assert.equal(revisions.wiki, "");
  assert.equal(calls, 1);
  assert.equal((await mf.dispatchFetch(base + "/changes", {
    headers: {"if-none-match": "W/" + changes.headers.get("etag")}
  })).status, 304);
  assert.equal((await get()).headers.get("x-feed-cache"), "revalidated");
  assert.equal(calls, 2);
  await hook("repository", key, true);
  assert.equal((await get()).status, 404);
  console.log(
    "PASS: single flight, task projection, conditional requests, signature, replay, revalidation and private transition",
  );
} finally {
  await mf.dispose();
}
