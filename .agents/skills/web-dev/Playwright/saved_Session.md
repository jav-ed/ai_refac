# Saved sign-in file

The way in that needs no token and no live Brave while it runs: one export of the owner's signed-in Brave session, saved to a file, then loaded into a `playwright-cli` browser of our own. It runs headless, so nothing appears on his screen. The other way (his running Brave through the Playwright extension) is on the page about the owner's own Brave, which also compares the two.

**Where the file lives:** `Scratch/Profile/auth.json` in the project root. `Scratch/` is the project's gitignored scratch folder, so the file is never tracked; if a project has no gitignored `Scratch/`, add one before saving anything. Never commit the file. For a server, commit only its encrypted form (below). Give it owner-only permissions (`chmod 600`).

Open this page when a task needs a signed-in site and the file is missing, when `goto` lands on a login wall, or when a site answers 403 to the headless browser.

## Use the file

```bash
playwright-cli -s=<name> open --config=<headless_Config.json from this skill's Playwright folder, copied out>
playwright-cli -s=<name> state-load Scratch/Profile/auth.json
playwright-cli -s=<name> goto "https://<the site>/"
```

`headless_Config.json` (next to this page) gives the browser a normal Chrome user-agent. Some sites, X among them, answer 403 to a headless browser that announces itself as "HeadlessChrome" (found 2026-11-17); with the config X loads at once. If `goto` lands on the site's login page, the cookies are dead: export again.

**Expiry:** check without printing values. X's login cookies (`auth_token`, `ct0`) last about six months: an export of 2026-04-25 was dead by 2026-10-21, a refresh of 2026-11-17 ran to 2027-05.

```bash
python3 -c "import json,time;[print(c['name'],time.strftime('%Y-%m-%d',time.gmtime(c['expires']))) for c in json.load(open('Scratch/Profile/auth.json'))['cookies'] if c['domain'].endswith('<site>') and c['expires']>0]"
```

## Export from the live Brave (no restart)

Verified 2026-11-17. With the live-Brave way in attached (token from the owner), one command saves the session of his whole Brave; nothing restarts and none of his tabs is touched.

```bash
mkdir -p Scratch/Profile
playwright-cli -s=brave goto https://<the site>/        # open the site once so its storage is part of the state
playwright-cli -s=brave state-save Scratch/Profile/auth.json
playwright-cli -s=brave detach
chmod 600 Scratch/Profile/auth.json
```

The file then holds the cookies of every site in his Brave (about 1960). Keep only the sites the task needs, so a leak costs less (here X):

```bash
python3 -c "import json;p='Scratch/Profile/auth.json';d=json.load(open(p));k=lambda s:s.lstrip('.').endswith(('x.com','twitter.com','twimg.com'));d['cookies']=[c for c in d['cookies'] if k(c['domain'])];d['origins']=[o for o in d.get('origins',[]) if k(o['origin'].split('//')[1])];json.dump(d,open(p,'w'))"
```

## Export through a Brave restart (fallback)

When the token way is not available. Brave restarts with a debugging port on his normal profile, which closes his windows: ask first. The attach and `state-save` after it are the same as above (untested after a restart; the old `x-post` export code was removed because `state-save` replaces it).

```bash
pkill brave; sleep 2
nohup brave --remote-debugging-port=9222 --user-data-dir=$HOME/.config/BraveSoftware/Brave-Browser >/tmp/brave.log 2>&1 &
disown
until curl -s --max-time 1 http://localhost:9222/json/version >/dev/null; do sleep 1; done
playwright-cli -s=brave attach --cdp=http://localhost:9222
```

## Encrypt for a server

A server cannot run the export; it needs an encrypted copy. Use `age` with both recipients (the keys `fnox` manages: local `~/.config/fnox/age.txt`, and the g12 server's):

```bash
age -r age1uy9ps3p4460de20v8fgvt6gyg5ml0wscesd32m4693567aaumgnsspt8x5 \
    -r age1areaucgxqcwvnsnr3mpz46g27pc9gf8qqcvaaa3k5fn3fluvde3s27cql9 \
    -o Scratch/Profile/auth.json.age Scratch/Profile/auth.json
```

On the server: `age -d -i ~/.config/fnox/age.txt auth.json.age > /tmp/auth.json`, `state-load` it, then delete `/tmp/auth.json`. Check a round trip with `age -d -i ~/.config/fnox/age.txt auth.json.age | head -c 50` (it should start with `{"cookies": [{"name":`); garbage means the local identity matches neither recipient (`fnox doctor`).

## Rules

- The file is his plaintext sign-in: owner-only permissions, gitignored, one folder, delete it when the task no longer needs it.
- Use a session of your own (`-s=<name>`), and act only as far as the task needs.
