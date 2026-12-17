import { DurableObject } from "cloudflare:workers";

const repositories = {
  "pillars-infra/public-edge-manager": 1341567791,
  "pillars-infra/among-clusters": 1353608022,
  "pillars-infra/advanced-fabrics-core": 1341347808,
  "biziops/identity-gitops": 1423312101,
  "8iops/agent-gitops": 1435935941,
  "strata-silica/storage-gitops": 1440886799,
  "siren-observer/observability-gitops": 1423312205,
  "re8ch/service-backend": 1367237854,
};
const town = "8iops/agent-gitops",
  historyRepo = "re8ch/service-backend";
const ttl = {
  activity: 600,
  commits: 900,
  issues: 600,
  discussions: 600,
  projects: 300,
  releases: 900,
  tags: 900,
  packages: 900,
  wiki: 900,
  insights: 1800,
  runs: 300,
};
const invalidate = {
  push: ["activity", "commits", "insights"],
  tag_push: ["activity", "tags"],
  create: ["activity", "tags"],
  delete: ["activity", "tags"],
  release: ["releases", "tags", "packages"],
  issues: ["issues", "projects"],
  issue_comment: ["issues"],
  sub_issues: ["issues"],
  pull_request: ["activity", "issues", "projects"],
  pull_request_review: ["activity"],
  discussion: ["discussions"],
  discussion_comment: ["discussions"],
  workflow_run: ["runs"],
  gollum: ["wiki"],
  package: ["packages"],
  registry_package: ["packages"],
  projects_v2: ["projects"],
  projects_v2_item: ["projects"],
  repository: Object.keys(ttl),
};
const enc = new TextEncoder();
const response = (data, status = 200, extra = {}) =>
  Response.json(data, {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Expose-Headers": "ETag, X-Feed-Checked, X-Feed-Cache",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    },
  });
const b64 = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
const stub = (env, repo) => env.FEED.getByName(repo);
async function bytes(r, max) {
  if (Number(r.headers.get("content-length")) > max) throw Error("size");
  const reader = r.body.getReader(),
    chunks = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > max) {
      await reader.cancel();
      throw Error("size");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(length);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}
async function hook(request, env) {
  const sig = request.headers.get("x-hub-signature-256") || "";
  if (!/^sha256=[0-9a-f]{64}$/.test(sig))
    return response({ error: "signature" }, 401);
  let body, p;
  try {
    body = await bytes(request, 4 * 1024 * 1024);
    p = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return response({ error: "payload" }, 400);
  }
  const repo = p.repository?.full_name,
    id = repositories[repo];
  if (!Number.isInteger(id) || p.repository?.id !== id)
    return response({ ignored: true }, 202);
  const mac = Uint8Array.from(sig.slice(7).match(/../g), (v) =>
    parseInt(v, 16),
  );
  let ok = false;
  for (const secret of [
    env.HOOKS && JSON.parse(env.HOOKS)[repo],
    env.APP_WEBHOOK,
  ].filter(Boolean)) {
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    if (await crypto.subtle.verify("HMAC", key, mac, body)) {
      ok = true;
      break;
    }
  }
  if (!ok) return response({ error: "signature" }, 401);
  let event = request.headers.get("x-github-event");
  if (event === "push" && p.ref?.startsWith("refs/tags/")) event = "tag_push";
  if (
    event === "workflow_run" &&
    !/\/(agent-town-task|agent-federation-task)\.yml$/.test(p.workflow?.path)
  )
    return response({ ignored: true }, 202);
  const digest = b64(await crypto.subtle.digest("SHA-256", body));
  const result = await stub(env, repo).notice(
    event,
    digest,
    p.repository.private !== false ||
      p.repository.visibility !== "public" ||
      p.action === "privatized" ||
      (event === "repository" &&
        ["deleted", "transferred", "renamed"].includes(p.action)),
  );
  return response(result);
}
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/hook" && req.method === "POST") return hook(req, env);
    if (req.method === "OPTIONS")
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET",
          "Access-Control-Allow-Headers": "If-None-Match",
        },
      });
    const m = path.match(/^\/v1\/([a-z0-9-]+\/[a-z0-9-]+)\/([a-z]+)$/);
    if (
      req.method !== "GET" ||
      !m ||
      !Object.hasOwn(repositories, m[1]) ||
      (!Object.hasOwn(ttl, m[2]) && m[2] !== "changes") ||
      (m[1] === historyRepo && m[2] !== "runs") ||
      (m[2] === "runs" && ![town, historyRepo].includes(m[1]))
    )
      return response({ error: "not found" }, 404);
    const repo = m[1],
      kind = m[2];
    try {
      const r = await stub(env, repo).read(repo, kind);
      if (!r.items)
        return response({ error: r.error || "unavailable" }, r.status || 503, {
          "Retry-After": "60",
        });
      const headers = {
        "X-Feed-Checked": new Date(r.at).toISOString(),
        "X-Feed-Cache": r.cache,
        ETag: r.etag,
      };
      if (req.headers.get("if-none-match")?.replace(/^W\//, "") === r.etag)
        return new Response(null, {
          status: 304,
          headers: {
            ...headers,
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Expose-Headers":
              "ETag, X-Feed-Checked, X-Feed-Cache",
            "Cache-Control": "no-store",
          },
        });
      return response(r.items, 200, headers);
    } catch (e) {
      console.error(e.name);
      return response({ error: "feed unavailable" }, 503);
    }
  },
};
const iso = (x) => x?.slice(0, 30);
const clean = (s, n = 250) =>
  String(s || "")
    .replace(/<!--[\s\S]*?(?:-->|$)/g, " ")
    .replace(/\S+@\S+|https?:\/\/\S+/g, " ")
    .trim()
    .slice(0, n);
const compact = (x) => ({
  title: clean(x.title || x.name || x.tag_name),
  number: x.number,
  html_url: x.html_url,
  comments: x.comments,
  updated_at: iso(x.published_at || x.updated_at),
  body: clean(x.body || x.short_description, 580),
  category: x.category && { name: x.category.name },
});
function project(repo, kind, rows) {
  if (kind === "runs")
    return rows.workflow_runs
      .filter(
        (x) =>
          x.repository?.id === repositories[repo] &&
          x.html_url.startsWith(
            "https://github.com/" + repo + "/actions/runs/",
          ) &&
          (/^AgentTown /.test(x.display_title) ||
            x.display_title.includes("agenttown-")),
      )
      .map((x) => ({
        repository: { full_name: repo },
        display_title: clean(x.display_title),
        id: x.id,
        status: x.status,
        conclusion: x.conclusion,
        run_number: x.run_number,
        html_url: x.html_url,
      }));
  if (!Array.isArray(rows)) throw Error("format");
  const base = "https://github.com/" + repo;
  switch (kind) {
    case "commits":
      return rows.map((x) => ({
        html_url: x.html_url,
        commit: {
          message: clean(x.commit.message, 400),
          committer: { date: x.commit.committer.date },
        },
      }));
    case "activity":
      return rows.slice(0, 20).map((x) => ({
        title: clean(x.ref.replace(/^refs\/(heads|tags)\//, "")),
        type: x.activity_type,
        updated_at: x.timestamp,
        html_url: base + "/activity",
      }));
    case "insights":
      return rows
        .slice(-52)
        .map((x) => ({ week: x.week, total: x.total, days: x.days }));
    case "tags":
      return rows.map((x) => ({
        title: clean(x.name),
        html_url: base + "/tree/" + encodeURIComponent(x.name),
        body: x.commit.sha.slice(0, 10),
      }));
    case "projects":
      return rows
        .filter((x) => x.public === true)
        .map((x) => ({ ...compact(x), public: true }));
    case "issues":
      return rows
        .filter((x) => !x.pull_request && !x.locked)
        .map((x) => ({
          ...compact(x),
          tasks: [
            ...String(x.body || "").matchAll(
              /^\s*[-*+]\s+\[([ xX])\]\s+(.+)/gm,
            ),
          ]
            .slice(0, 12)
            .map((t) => ({ done: t[1] !== " ", title: clean(t[2], 140) })),
          subissues: x.sub_issues_summary?.total || 0,
          labels: x.labels.map((l) => l.name).slice(0, 8),
        }));
    case "discussions":
      return rows
        .filter(
          (x) =>
            !x.locked &&
            !/agenttown-dispatch/i.test(x.body) &&
            !/agentTown 任务池/i.test(x.title),
        )
        .map(compact);
    default:
      return rows.filter((x) => !x.draft).map(compact);
  }
}
function source(repo, kind) {
  const org = repo.split("/")[0];
  if (kind === "projects")
    return "https://api.github.com/orgs/" + org + "/projectsV2?per_page=50";
  if (kind === "packages" || kind === "wiki")
    return (
      "https://github.com/" +
      repo +
      (kind === "wiki" ? "/wiki/_pages" : "/packages")
    );
  const paths = {
    activity: "activity?per_page=20",
    commits: "commits?per_page=100",
    discussions: "discussions?sort=updated&direction=desc&per_page=25",
    issues: "issues?state=open&sort=updated&per_page=60",
    releases: "releases?per_page=12",
    tags: "tags?per_page=20",
    insights: "stats/commit_activity",
    runs:
      "actions/workflows/" +
      (repo === town ? "agent-town-task.yml" : "agent-federation-task.yml") +
      "/runs?per_page=100",
  };
  return "https://api.github.com/repos/" + repo + "/" + paths[kind];
}
// GitHub does not offer a REST wiki index. Read only the public, repository-scoped link list.
async function publicIndex(repo, kind, res) {
  if (kind === "projects") {
    const prefix = "/orgs/" + repo.split("/")[0] + "/projects/";
    const rows = [];
    let current;
    const page = new HTMLRewriter()
      .on('a[id^="project_"]', {
        element(el) {
          const href = el.getAttribute("href");
          current = null;
          if (
            !href?.startsWith(prefix) ||
            !/^\d+$/.test(href.slice(prefix.length))
          )
            return;
          current = {
            number: Number(href.slice(prefix.length)),
            title: "",
            public: true,
          };
          rows.push(current);
        },
        text(t) {
          if (current) current.title += t.text;
        },
      })
      .transform(res);
    await page.body.pipeTo(new WritableStream({ write() {} }));
    return rows.map((x) => ({ ...x, title: clean(x.title) }));
  }

  const links = new Map(),
    org = repo.split("/")[0];
  const prefix =
    kind === "wiki" ? "/" + repo + "/wiki/" : "/orgs/" + org + "/packages/";
  const html = new HTMLRewriter().on("a[href]", {
    element(el) {
      const href = el.getAttribute("href");
      if (
        !href?.startsWith(prefix) ||
        href.includes("?") ||
        href.includes("#") ||
        links.size >= 40
      )
        return;
      const tail = href.slice(prefix.length);
      if (
        !tail ||
        tail.startsWith("_") ||
        (kind === "packages" && !tail.includes("/package/"))
      )
        return;
      let title;
      try {
        title = decodeURIComponent(tail.split("/package/").at(-1));
      } catch {
        return;
      }
      links.set(href, {
        title: clean(kind === "wiki" ? title.replaceAll("-", " ") : title),
        html_url: "https://github.com" + href,
        body: kind === "wiki" ? "Wiki" : tail.split("/")[0],
      });
    },
  });
  const out = html.transform(res);
  await out.body.pipeTo(new WritableStream({ write() {} }));
  return [...links.values()];
}
export class ProductFeed extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = ctx.storage.kv;
    this.pending = new Map();
  }
  notice(event, digest, hidden) {
    const ids = this.db.get("seen") || [];
    if (ids.includes(digest)) return { duplicate: true };
    this.db.put("seen", [digest, ...ids.slice(0, 63)]);
    if (hidden) {
      this.db.put("blocked", true);
      for (const k of Object.keys(ttl)) this.db.delete(k);
    } else if (event === "repository") this.db.delete("blocked");
    const targets = Object.hasOwn(invalidate, event) ? invalidate[event] : [];
    for (const k of targets) {
      this.db.put("revision:" + k, crypto.randomUUID());
      this.db.delete("retry:" + k);
    }
    this.db.put("lastEvent", { event, at: Date.now() });
    return { accepted: true, invalidated: targets };
  }
  async token(repo) {
    if (!this.env.APP_KEY) return null;
    const now = Math.floor(Date.now() / 1000);
    if (this.auth?.until > now + 90) return this.auth.value;
    const jwt = [
      "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9",
      b64(
        enc.encode(
          JSON.stringify({
            iat: now - 60,
            exp: now + 480,
            iss: this.env.APP_ID,
          }),
        ),
      ),
    ].join(".");
    const key = await crypto.subtle.importKey(
      "pkcs8",
      Uint8Array.from(atob(this.env.APP_KEY), (x) => x.charCodeAt(0)),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signed =
      jwt +
      "." +
      b64(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(jwt)));
    const headers = {
      "User-Agent": "RE8CH-Product-Feed",
      Authorization: "Bearer " + signed,
      "Content-Type": "application/json",
    };
    const get = await fetch(
      "https://api.github.com/repos/" + repo + "/installation",
      { headers, redirect: "manual" },
    );
    if (get.status === 404) return null;
    if (!get.ok) throw Error("installation");
    const { id } = await get.json();
    const t = await fetch(
      "https://api.github.com/app/installations/" + id + "/access_tokens",
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          repository_ids: [repositories[repo]],
          permissions: {
            contents: "read",
            actions: "read",
            issues: "read",
            discussions: "read",
            pull_requests: "read",
            packages: "read",
          },
        }),
      },
    );
    if (!t.ok) throw Error("authorization");
    const { token, expires_at } = await t.json();
    this.auth = { value: token, until: Date.parse(expires_at) / 1000 };
    return token;
  }
  async read(repo, kind) {
    if (this.db.get("blocked")) return { status: 404 };
    if (kind === "changes") {
      const items = Object.keys(ttl).map((k) => [
        k,
        this.db.get("revision:" + k) || "",
      ]);
      return {
        items,
        cache: "local",
        at: Date.now(),
        etag:
          '"' +
          b64(
            await crypto.subtle.digest(
              "SHA-256",
              enc.encode(JSON.stringify(items)),
            ),
          ) +
          '"',
      };
    }
    const old = this.db.get(kind),
      rev = this.db.get("revision:" + kind),
      now = Date.now();
    if (old && old.rev === rev && now - old.at < ttl[kind] * 1000)
      return { ...old, cache: "hit" };
    if (this.db.get("retry:" + kind) > now) return { status: 503 };
    if (this.pending.has(kind)) return this.pending.get(kind);
    const promise = this.refresh(repo, kind, old, rev)
      .catch((e) => {
        console.error(e.name);
        this.db.put("retry:" + kind, Date.now() + 30000);
        return { status: 503 };
      })
      .finally(() => this.pending.delete(kind));
    this.pending.set(kind, promise);
    return promise;
  }
  async refresh(repo, kind, old, rev) {
    const url = source(repo, kind),
      web = !url.startsWith("https://api.github.com/");
    const headers = { "User-Agent": "RE8CH-Product-Feed/1.0" };
    if (old?.upstream) headers["If-None-Match"] = old.upstream;
    if (!web) {
      const token = await this.token(repo);
      if (token) {
        const check = await fetch("https://api.github.com/repos/" + repo, {
          headers: {
            ...headers,
            "If-None-Match": "",
            Authorization: "Bearer " + token,
          },
          redirect: "manual",
        });
        if (!check.ok) throw Error("visibility");
        const meta = await check.json();
        if (
          meta.id !== repositories[repo] ||
          meta.private ||
          meta.visibility !== "public"
        )
          return { status: 404 };
        headers.Authorization = "Bearer " + token;
      }
    }
    let r = await fetch(url, {
      headers,
      redirect: web ? "follow" : "manual",
      signal: AbortSignal.timeout(13000),
    });
    const directory =
      kind === "projects" && [401, 403, 404, 429].includes(r.status);
    if (directory)
      r = await fetch(
        "https://github.com/orgs/" +
          repo.split("/")[0] +
          "/projects?query=is%3Aopen",
        { signal: AbortSignal.timeout(8000) },
      );
    if (![200, 304].includes(r.status)) {
      const wait =
        r.status === 202 ? 15 : r.status === 403 || r.status === 429 ? 120 : 60;
      this.db.put("retry:" + kind, Date.now() + wait * 1000);
      return {
        status: r.status === 404 ? 404 : 503,
        error:
          r.status === 202
            ? "computing"
            : "upstream " +
              r.status +
              (r.headers.get("x-ratelimit-remaining") === "0" ? " quota" : ""),
      };
    }
    const items =
      r.status === 304
        ? old.items
        : web || directory
          ? await publicIndex(repo, kind, r)
          : project(
              repo,
              kind,
              JSON.parse(
                new TextDecoder().decode(await bytes(r, 10 * 1024 * 1024)),
              ),
            );
    const etag =
      '"' +
      b64(
        await crypto.subtle.digest(
          "SHA-256",
          enc.encode(JSON.stringify(items)),
        ),
      ) +
      '"';
    if (this.db.get("blocked") || this.db.get("revision:" + kind) !== rev)
      return { status: 503 };
    const entry = {
      items,
      rev,
      etag,
      at: Date.now(),
      upstream: directory
        ? null
        : r.status === 304
          ? old.upstream
          : r.headers.get("etag"),
    };
    this.db.put(kind, entry);
    return { ...entry, cache: r.status === 304 ? "revalidated" : "miss" };
  }
}
