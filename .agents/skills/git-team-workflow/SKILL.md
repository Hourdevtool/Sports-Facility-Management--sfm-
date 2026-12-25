---
name: git-team-workflow
description: Team Git collaboration workflow for starting tasks, syncing from dev, installing dependencies, branching, and guiding users to open GitHub Pull Requests. Use whenever starting a new task/feature/fix, preparing a git branch, finishing development work, pushing changes, or when the user asks about git team workflow, branching, or creating a Pull Request (ทำงานร่วมกันเป็นทีม, git workflow, pull dev, สร้าง branch, เปิด PR).
---

# Git Team Workflow

Follow this workflow strictly whenever starting a new development task, managing branches, or finishing changes for team collaboration.

## Core Rules (Non-Negotiable)

- **Never commit or push directly to `main` or `dev`.** All changes must go through a Pull Request on GitHub (`feature/*` or `fix/*` -> PR -> `dev` -> PR -> `main`).
- **Never commit on local `dev`.** Use `dev` strictly for pulling the latest team updates.
- **Never force push (`git push --force`)** and **never delete `main` or `dev`**.
- **Check `git status` first** before switching branches. If uncommitted changes exist, ask the user whether to commit, stash (`git stash`), or discard them—never discard work silently.

---

## Step 1: Start Every New Task From Latest `dev` + `npm i`

Before writing any code or starting a new task for the first time, always return to `dev`, pull the latest code, and sync dependencies:

```bash
git status
git checkout dev
git pull origin dev
npm i
```

- Always run `npm i` immediately after pulling `dev` so `node_modules` stays in sync with any dependency updates merged by teammates.
- If `git pull origin dev` fails due to local modifications or untracked conflicts, stop and resolve with the user before continuing.

---

## Step 2: Create a New Development Branch

Only **after** `git pull origin dev` and `npm i` succeed, create and switch to a new short-lived branch from `dev`:

```bash
git checkout -b <type>/<short-kebab-name>
```

### Branch Naming Conventions
| Type | Pattern | Example |
|---|---|---|
| New feature | `feature/<name>` or `feature/<issue>-<name>` | `feature/12-login-page` |
| Bug fix | `fix/<name>` or `fix/<issue>-<name>` | `fix/45-session-timeout` |
| Refactor / Chore / Docs | `refactor/<name>`, `chore/<name>`, `docs/<name>` | `chore/update-eslint` |
| Production emergency | `hotfix/<name>` *(branch from `main`, merge to both `main` & `dev`)* | `hotfix/auth-crash` |

- Double-check spelling of the prefix (`feature/`, not `feacture/`).
- Confirm the active branch with `git branch --show-current` before starting edits.

---

## Step 3: Develop, Commit, Sync `dev`, and Push

1. **Commit in small, logical chunks** using Conventional Commits prefixes (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`):
   ```bash
   git add <files>
   git commit -m "feat: add login form validation"
   ```
2. **Sync latest `dev` into the feature branch before pushing** (resolve any conflicts on the feature branch, never on `dev`):
   ```bash
   git fetch origin dev
   git merge origin/dev
   ```
   - If `package.json` or `package-lock.json` changed during merge, run `npm i` again.
3. **Verify before pushing**:
   - Run relevant checks (e.g., `npm run lint` / `npm run build` / tests) to ensure no lint, type, or build errors.
4. **Push the branch to GitHub**:
   ```bash
   git push -u origin <branch-name>
   ```

---

## Step 4: Notify User With GitHub Pull Request Steps (Mandatory After Development)

As soon as development is complete and the branch has been pushed to `origin`, **always provide the user with clear, step-by-step instructions to open a Pull Request on GitHub**.

Check the repository URL (`git remote get-url origin`) to construct a direct compare link when available. Present the handoff using this template:

```markdown
### ขั้นตอนการเปิด Pull Request บน GitHub

1. **ไปที่หน้า GitHub ของโปรเจกต์เพื่อสร้าง PR:**
   - เปิดลิงก์: `https://github.com/<owner>/<repo>/compare/dev...<branch-name>?expand=1`
   - หรือเข้าไปที่แท็บ **Pull requests** -> กดปุ่ม **New pull request**
2. **ตรวจสอบ Branch ปลายทางและต้นทางให้ถูกต้อง:**
   - **base:** `dev` *(ห้ามเลือก `main`)*
   - **compare:** `<branch-name>`
3. **กรอกชื่อ PR (Title):**
   - `<type>: <สรุปสิ่งที่ทำสั้นๆ ชัดเจน>`
4. **กรอกรายละเอียด PR (Description):**
   - **สิ่งที่ทำ (Summary):** <สรุปรายการที่พัฒนาหรือแก้ไข>
   - **การตรวจสอบ (Verification):** <คำสั่งหรือขั้นตอนที่ทดสอบแล้ว เช่น `npm run lint`, `npm run build`>
   - **Issue ที่เกี่ยวข้อง (ถ้ามี):** `Closes #<issue-number>`
5. **ตั้งค่าและกดสร้าง:**
   - เลือก **Reviewers** ในทีม (ถ้ามี) และตรวจสอบว่าไม่มี merge conflict
   - กดปุ่ม **Create pull request**
```

---

## Step 5: Post-Merge Cleanup (Optional Reminder)

After the Pull Request is reviewed and merged into `dev` on GitHub (remote branch auto-deleted), remind the user how to clean up locally when starting the next task:

```bash
git checkout dev
git pull origin dev
git branch -d <branch-name>
git fetch --prune
```
