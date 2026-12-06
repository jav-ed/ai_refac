# Create A Forgejo Repository

Creating an empty repository on Forgejo (`git.zetunweb.com`) for code that already exists locally, so it can be pushed and later cloned elsewhere or given a pipeline. The endpoints and fields were checked against the server's own API description (Forgejo 16.0.7); the create call itself has not been run from this skill yet.

## Safety Boundary

This changes the server. Confirm three things with the user first, every time: the organisation (or the user's own account), the repository name, and whether it is private. Never create a repository because a task seems to need one.

## Check Access And The Name

Run from the skill secret folder:

```bash
cd .agents/skills/ci-cd/Platform/Secrets
```

The token must work, read-only first:

```bash
fnox exec -- sh -c 'curl -fsS \
  -H "Authorization: token $FORGEJO_API_TOKEN" \
  -H "Accept: application/json" \
  "https://git.zetunweb.com/api/v1/user"'
```

A 401 or 403 means stop: do not try the create call with a stale or under-scoped token.

The name must be free: this must answer 404.

```bash
fnox exec -- sh -c 'curl -sS -o /dev/null -w "%{http_code}\n" \
  -H "Authorization: token $FORGEJO_API_TOKEN" \
  "https://git.zetunweb.com/api/v1/repos/ORG/NAME"'
```

## Create It

In an organisation (organisations in use include `infra`, `Rishta`, `inform_Space`, `zetun_Web`, `ai-tools`):

```bash
fnox exec -- sh -c 'curl -fsS -X POST \
  -H "Authorization: token $FORGEJO_API_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"NAME\", \"private\": true, \"auto_init\": false, \"default_branch\": \"main\"}" \
  "https://git.zetunweb.com/api/v1/orgs/ORG/repos"'
```

In the user's own account, the same body goes to `POST https://git.zetunweb.com/api/v1/user/repos`.

- `auto_init: false` leaves the repository empty, so the existing local history can be pushed without a conflict.
- Expected: HTTP 201 and JSON with `full_name` = `ORG/NAME`, `private` as asked, `empty: true`.
- 409 or 422: the name is taken or invalid; 403 or 404 on the organisation route: the token cannot create there. Stop and tell the user; do not try another name or owner on your own.

## Afterwards

- The HTTPS remote is `https://git.zetunweb.com/ORG/NAME.git`; it is added and pushed in the local repository as the task that needed it says.
- A pipeline comes later, if at all: [Integration](../../Application/Integration/first_Setup.md) and [trigger checks](../../Application/Trigger/repo_Trigger_Checks.md).
