---
name: ui-edit-mode
description: Preview-only edit mode for ANY object being worked on (web page, app screen, POS, dashboard, component, document, design, script or config), not only WISMIR files. All changes are made in a scratch copy and shown as a private preview; the original is NOT touched until the owner says "tayangkan". Use whenever the owner says "mode edit", "ui-edit-mode", "edit dulu", "pratinjau dulu", "coba dulu", "jangan langsung ke code", or wants to try changes to whatever is being built right now, even if no file is named.
---

# Edit mode (preview only until "tayangkan")

Owner's rule (2026-11-29, widened 2026-12-06 to every object): while editing in this mode, **the original is never changed** until the owner says **"tayangkan"**. Edits live only in a scratch copy and in a private preview. This protects things that are live (the shop's POS, a published page, a shared document) from half-finished ideas. Reply in Indonesian, plain words (see `CLAUDE.md` if the project has one).

## 1. Decide the target

The target is whatever the owner is working on, not a fixed list. Pick it in this order:

1. What the owner names in the message (file, page, screen, document, Artifact link).
2. What this conversation has been working on most recently (the last file, page, Artifact or document touched).
3. If still unclear, ask one short question with the likely candidates. Do not guess when a wrong guess would edit the wrong thing.

Say the target in one line ("Target: halaman X"), so the owner can correct it early.

Known WISMIR targets (have a ready preview Artifact, reuse its URL):
- POS `pos.html`: https://claude.ai/artifact/9U7Av8UErEt74RgLs7YZnV
- Dashboard `dashboard.html`: https://claude.ai/artifact/254sCf7gfKLiLZq1ds5Ao4

If a known URL says "not found", it was deleted: look for the current link in `CLAUDE.md` (search for "preview artifact") before publishing a new one, and tell the owner the link changed.

## 2. Start

1. Read `CLAUDE.md` if it exists (owner's decisions, do not undo). Greet the owner in one or two lines.
2. Copy the target into the scratchpad, for example `<scratchpad>/<name>.edit.<ext>`. For a folder, copy only the files that will change. **All edits go to the copy.** Do not edit the original, do not commit, do not push, do not open a pull request, do not overwrite a published page.
3. Build the preview from the scratch copy, in the form that fits the target:
   - **Web page, screen, UI, dashboard:** publish one private Artifact. Wrap the page for Artifacts: remove doctype/html/head/body, charset/viewport/theme-color/manifest/icon links, keep `<title>` first. Use sample data only, never the owner's real data or secrets.
   - **Document, deck, sheet, design:** build the draft in the fitting Artifact type (or show it in the reply if short), from the copy.
   - **Code, script, config with nothing to look at:** edit the copy, run it or its checks on the copy only, and show the result and a short diff summary.
   - **An Artifact that already exists and is not one of the WISMIR previews above:** do not edit it in place. Publish the preview as a new private Artifact titled "<name> (pratinjau)" so the original stays as it is.
4. Say once what the preview cannot do (for example Sheets sync, printer, downloads, camera do not work inside an Artifact).

WISMIR notes: build the POS/dashboard preview with `node tests/make_preview.js <scratchpad>` on a temporary copy of the repo root, or apply the same replacements it does (sample data hook, title) to the scratch copy. Audit sample data lives in `tests/pos-audit-demo.js`.

## 3. During editing

- Each owner request: change the scratch copy, rebuild, republish the **same** preview URL, then say in one short message what changed.
- Owner comments on an Artifact arrive as "Artifact comment sent to Claude": change the scratch copy, republish, and reply in that comment thread (the session line stays one short sentence). Leave resolving to the owner.
- When a request is ambiguous (for example which page), pick the narrower reading, say which one you picked, and offer the wider one.
- Keep a short running list of the changes made (in the scratchpad, not in the project) so "tayangkan" can be applied exactly. Note in that list whether any change touches the Apps Script (`Code.gs`), because that decides the final message after "tayangkan".
- Stop hooks that ask to commit and push: do **not** commit scratch files or edit the original for them. Answer that the owner has not said "tayangkan" yet. Tests, screenshots and scratch copies are never committed.
- If the owner switches to another object mid-session, start a separate scratch copy and preview for it and keep a separate change list per object, so "tayangkan" can apply one without the other.

## 4. On "tayangkan"

Only then, and only for the object the owner means (ask if several are pending). "Tayangkan" is the owner's go-ahead for the whole path below, so carry it through to the end without asking again for each step (branch, push, pull request, merge).

1. Apply the listed changes to the real original. In a git project on `main`, use a new branch `claude/...`. Update the tests and docs that the change affects (for WISMIR: tests, `CLAUDE.md`, and `PANDUAN.md` if setup steps changed). If `Code.gs` changed in the WISMIR repo, first make it safe to install late as described in section 1 of the project skill **`wismir-ship`** (new columns at the end, `CODE_VERSION` and `NEED_CODE` bumped to the same number, the apps tolerate the old script).
2. Test only what the change touches: the part that was changed and the parts directly related to it (code that calls it, shares its data, or sits next to it in the same flow). Do not run the whole test suite just by habit; it wastes time and hides the result that matters. Run the whole suite only when the owner asks, or when the change reaches everything (shared helpers used by almost every test, `Code.gs`, storage or sync core). Never ship on a failing test: fix it or report it.
   - **WISMIR repo:** pick the tests from `tests/run_all.sh` as `wismir-ship` section 2 describes (one at a time, each against a fresh fake Sheets server).
   - **Other git projects:** run only the project's tests or checks that cover the changed and related parts.
   - **Not a git project** (a document, a published Artifact, a loose file): check only the changed parts and what they connect to, for example links, totals or formulas that depend on them.
   - In the final message always say which parts were **not** tested and what could go wrong there, in plain words (for example: "Kasir dan Struk tidak dites; kalau perubahan menu merusak tombolnya, kasir tidak bisa membukanya").
3. Ship it:
   - **Git projects (WISMIR and others):** push, open a pull request, and **merge right away without asking**, even when `Code.gs` changed.
   - **Not a git project:** write the change over the original (or republish the original Artifact) and tell the owner exactly where.
4. **If the Apps Script changed** (`Code.gs` or any other Apps Script file, in any project), the final message must carry two links, because the owner has to paste the new code into Apps Script by hand and the Sheet is where it is checked:
   - the **Code.gs link**, written out in full (the file on GitHub on the merged branch), never just "open Code.gs on GitHub", and
   - the **Google Sheet link** that the script belongs to,
   plus the short steps: open the Sheet, Extensions, Apps Script, paste the new code, save, then deploy a **new version** of the existing deployment (never a new deployment, because that changes the URL on every device).
   - **WISMIR repo:** use the exact heading, link, Sheet link and steps from section 4 of **`wismir-ship`**. The owner has two Apps Scripts (dashboard/POS and the website catalog in the `Wismirmuslim` repo), so always say which one. The Sheet link is not in the repo: find it with the Google Drive connector (the spreadsheet titled `Dashboard-wismir`); if the connector is not available, say so and ask the owner to open the Sheet from Google Drive.
   - **Other projects:** look for the two links in the project first (`CLAUDE.md`, `PANDUAN.md`, comments at the top of `Code.gs`); if one is missing, ask the owner once and never invent a link.
   - If the Apps Script did not change, do not mention these links.
5. Tell the owner in a few plain words what changed, and point out when it touches something sensitive (checkout, sync, shifts, payments, anything the owner's customers or staff use live).

If the owner says "batal" or "buang", delete the scratch copy and the preview's change list, and leave the original as it is.
