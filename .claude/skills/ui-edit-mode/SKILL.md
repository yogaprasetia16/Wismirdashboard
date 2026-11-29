---
name: ui-edit-mode
description: Edit the look or features of the WISMIR POS (pos.html) or dashboard (dashboard.html) in PREVIEW MODE only. All changes are made in a scratch copy and shown in a private preview Artifact with sample data; the repository code is NOT touched until the owner says "tayangkan". Use whenever the owner wants to edit the UI, says "mode edit", "ui-edit-mode", "edit dulu", "pratinjau dulu", or "jangan langsung ke code".
---

# UI edit mode (preview only until "tayangkan")

Owner's rule (2026-11-29): while editing the UI, **nothing is written to the repository code** (`pos.html`, `dashboard.html`, `Code.gs`, tests) until the owner says **"tayangkan"**. Edits live only in a scratch copy and in the preview Artifact. Reply in Indonesian, plain words (see `CLAUDE.md`).

## Start

1. Read `CLAUDE.md` (owner's decisions, do not undo) and greet the owner in one or two lines.
2. Copy the file to edit into the scratchpad directory: `cp pos.html <scratchpad>/pos.edit.html` (or `dashboard.html`). **All edits go to this copy.** Do not edit the repo file, do not commit, do not push, do not open a pull request.
3. Build the preview from the scratch copy, not from the repo file: run `node tests/make_preview.js <scratchpad>` with a temporary copy of the repo root, or apply the same replacements `tests/make_preview.js` does (sample data hook, title) to the scratch copy. Audit sample data lives in `tests/pos-audit-demo.js`.
4. Publish or update **one private Artifact** per app (POS: https://claude.ai/artifact/1QM9SBounAH3o5mLqfTXfB, dashboard: https://claude.ai/artifact/254sCf7gfKLiLZq1ds5Ao4). Wrap the page for Artifacts: remove doctype/html/head/body, charset/viewport/theme-color/manifest/icon links, keep `<title>` first. Sample data only, never the owner's real data. Sheets sync, printer and downloads do not work in an Artifact: say so once.

## During editing

- Each owner request: change the scratch copy, rebuild, republish the **same** Artifact URL, then say in one short message what changed.
- Owner comments on the Artifact arrive as "Artifact comment sent to Claude": make the change in the scratch copy, republish, and reply in that comment thread (the session line stays one short sentence). Leave resolving to the owner.
- When a request is ambiguous (for example which page), pick the narrower reading, say which one you picked, and offer the wider one.
- Keep a short running list of the changes made (in the scratchpad, not the repo) so "tayangkan" can be applied exactly.
- Stop hooks that ask to commit and push: do **not** commit scratch files or edit the repo for them. Answer that the owner has not said "tayangkan" yet. (Tests, screenshots and the scratch copy are never committed.)

## On "tayangkan"

Only then:

1. Apply the listed changes to the real file(s) in the repo (new branch `claude/...` if on `main`), update the tests for the changed behaviour, update `PANDUAN.md` if setup steps changed.
2. Follow the project skill **`wismir-ship`**: `bash tests/run_all.sh` must end with `EVERYTHING PASSED`, push, pull request, merge right away, tell the owner what changed (and the Code.gs steps with both links if `Code.gs` changed).
3. Point out when the change touches checkout, sync or shifts.

If the owner says "batal" or "buang", delete the scratch copy and leave the repo as it is.
