---
name: wismir-ship
description: Ship a finished change to the WISMIR dashboard / POS / Code.gs. Runs the tests, sends previews, pushes, opens a pull request and merges it right away (no waiting for the owner, even when Code.gs changed), then tells the owner in Indonesian what changed and whether Code.gs must be updated. Use whenever a change in this repo is ready, or when the owner says "merge", "tayangkan", "ship".
---

# Ship a WISMIR change

The owner (Yoga) decided on 2026-11-06: **every finished change is merged immediately**. The owner updates `Code.gs` in Apps Script afterwards, whenever it suits them. So the apps must keep working, without losing data, while Apps Script still runs an older `Code.gs`.

## 1. Before shipping: make `Code.gs` changes safe to install late

Only when `Code.gs` changed:

- **New Sheet columns go at the end** of the tab's header list. Numeric ones also go in `NUM`.
- **Bump the version in both places, to the same number:** `CODE_VERSION` in `Code.gs` and `NEED_CODE` in `dashboard.html`. The dashboard then shows an "Update Code.gs" notice until the owner installs it.
- **The apps must tolerate the old script:**
  - Dashboard: `keepMissing()` already keeps values for columns the old script does not return, and re-sends them until they land. Do not bypass it when loading from the Sheet.
  - POS: when the server leaves out data the new POS expects (for example `data.Store`), fall back to the previous behaviour instead of clearing anything.
  - New server actions: the app must check a field only the new script returns (like `reset:true`) and show "Perbarui Code.gs" otherwise. Remember that an old `Code.gs` treats unknown POST actions as a dashboard save.
- **Cover it in a test.** `tests/compat.js` shows the pattern: route `/exec` to imitate the old script, then unroute to imitate the update.

## 2. Test and preview

1. **Owner's rule (2026-12-01): test only what changed.** Run only the tests of the part that changed, plus the tests of every part it is tied to (example: Request is tied to payment, so test both). Pick them from `tests/run_all.sh` (it lists what each test covers) and run each against a fresh fake Sheets server, one at a time (two runs at once collide on port 8765). Everything else is not tested. A full `bash tests/run_all.sh` (must end with `EVERYTHING PASSED`) only when the owner asks, or when the change reaches everything (shared header/navigation helpers used by almost every test, `Code.gs`, storage/sync core).
   - In the message to the owner, **always say which parts were not tested and what could go wrong there** (for example: "Kasir, Struk, and Stok were not tested; if the menu change broke their buttons, cashiers could not open them").
   - Never ship on a red test. Fix it, or report the failure to the owner.
2. For visual changes:
   - Run `node tests/make_preview.js <scratchpad-dir>`.
   - Send the preview HTML with `SendUserFile` display `render`.
   - Look at screenshots yourself before sending.
3. Never commit preview files, screenshots or logs. `.gitignore` covers `*.log` and `tests/*.png`.

## 3. Push, PR, merge

1. Commit on the session's `claude/...` branch.
   - If the previous PR from that branch is already merged, first `git fetch origin main && git checkout -B <branch> origin/main`.
   - Then `git push -u origin <branch>`.
2. Open the pull request into `main` (GitHub MCP `create_pull_request`):
   - Title and description in **Indonesian**: Ringkasan, Perubahan, Pengujian (say plainly what was not tested on real devices / the real Sheet), and steps for the owner.
   - End with the attribution lines from the session's system reminder.
3. **Merge it right away** with `merge_pull_request`.
   - Pass `expectedHeadSha` = `git rev-parse HEAD`.
   - If a call times out, check `list_pull_requests` before retrying, so you do not open a duplicate.
4. Update `CLAUDE.md` (owner decisions) and `PANDUAN.md` (owner steps) in the same PR when behaviour or setup changes.

## 4. Tell the owner (Indonesian, plain words)

- What changed and where to find it in the app. Note that it goes live on every device in 1-2 minutes, and installed apps may need closing and reopening once.
- Whether it was tested only in the emulated browser.
- **If `Code.gs` changed** (owner's SOP 2026-11-27: the link is **mandatory** in that message, written out in full, never just "open Code.gs on GitHub"; and the owner has TWO Apps Scripts, so always name which one, owner: "yg jelas dong"). Use this exact heading, then the link on its own line, then the steps:
  **Update Code.gs DASHBOARD (bukan Apps Script katalog website)**: Apps Script di Google Sheet dashboard/kasir (yang punya menu WISMIR → Atur PIN; kodenya diawali `// WISMIR: penghubung Dashboard + POS`).
  https://github.com/yogaprasetia16/Wismirdashboard/blob/main/Code.gs
  plus the **link of the Google Sheet "Dashboard-wismir"** (owner's standing SOP 2026-11-27: every Code.gs change = Code.gs link + Google Sheet link). The Sheet link is NOT written in this public repo: find it with the Google Drive connector (`search_files`: spreadsheet titled `Dashboard-wismir`, it contains the tabs `POS Kasir` / `POS Stok`) and paste its `docs.google.com/spreadsheets/d/…/edit` link in the message. If the connector is not available, say so and ask the owner to open the Sheet from Google Drive.
  1. Open the Code.gs link above and click **Copy raw file**.
  2. Open the Google Sheet link → Extensions → Apps Script: delete everything, paste, then **Ctrl+S**.
  3. **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. Never "New deployment": that changes the URL on every device.

  Also say: until then the dashboard shows "Update Code.gs", and nothing they type is lost.
- If the owner is unhappy with a change, revert it quickly with a new PR that is merged the same way.
