# Public GitHub feed

The Cloudflare Worker at github.srn.observer uses one SQLite Durable Object per allowlisted repository. Deploy worker.mjs as an ES module, bind FEED to ProductFeed and preserve existing secrets and the v1 SQLite migration. Run npm ci and npm test here before deployment. The website build does not deploy this Worker.

GET /v1/{owner}/{repo}/{kind} returns compact public rows. The changes resource only reads local revision identifiers. Clients send If-None-Match, pause checks when hidden and fall back to anonymous REST when appropriate. Open issue checklists come from the recent issues page. Weekly totals use GitHub commit statistics. Public organization projects can span repositories. Wiki and package links use the public GitHub directory markup. Verify these links after upstream HTML changes.

POST /hook requires GitHub SHA-256 signatures. Configure HOOKS as a secret JSON map keyed by full repository name. Subscribe to push, create, delete, release, issues, issue_comment, pull_request, pull_request_review, discussion, discussion_comment, gollum, registry_package and repository. Include workflow_run for AgentTown. The historical runs repository only needs workflow_run and repository. No payloads are stored. A repository visibility change blocks reads and clears rows.

Optional GitHub App secrets are APP_ID and APP_KEY (base64 PKCS8 DER). Use selected public repositories and read-only contents, issues, discussions, actions, pull requests and packages. APP_WEBHOOK is only needed if accepting GitHub App deliveries directly. Never include credentials in site assets. Check upstream quota errors separately from successful webhook deliveries.
