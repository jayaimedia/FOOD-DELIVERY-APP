# OORILO: rules for Claude

## Rule: record every change
After any change to the code, setup or server, and before reporting it as done, use the
`record-changes` skill (`.claude/skills/record-changes/SKILL.md`). In short:
1. `CHANGELOG.md`: what changed, in plain words. Say if it is not live yet.
2. `PROJECT_STATUS.md`: keep "Features", "Open" and what is live true.
3. `README.md`: update when a feature, folder, command, link or limit that a reader needs has changed.
4. Project memory: save only what the files above do not record (owner decisions, preferences, outside accounts).

## Project rules
- Read `PROJECT_STATUS.md` before scanning the repository.
- Commit, push and deploy only when the owner asks. Back up the server database before deploying (`DEPLOY.md`).
- No database reset or overwrite, large migration or framework change without the owner's approval.
- The repository is public: never write passwords, keys, tokens or server access details into it.
- Do not show made-up orders, payments or revenue in the app.
- Make small targeted changes and test them (`npm test` in `apps/backend`, builds in `apps/web` and `apps/admin`).
- Report to the owner in short, plain language.
