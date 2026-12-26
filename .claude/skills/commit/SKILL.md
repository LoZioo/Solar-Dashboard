---
name: commit
description: Create a Git commit for Solar-Retro-Cottage when explicitly requested, using Conventional Commits.
---

# Commit

Inspect `git status`, `git diff`, and `git diff --cached`. On an unborn branch, inspect new files with `git status --short`. Stage only the paths within the user's requested scope.

Group changes by purpose when separate commits improve review. Exclude credentials, private Home Assistant configuration, and local test output. Inspect the complete staged diff, including previously staged changes. Ask before proceeding if unrelated staged changes would be included.

Use a concise English Conventional Commit subject up to 72 characters. Use one line in the form `type: description`. Typical types are `feat`, `fix`, `refactor`, `docs`, `style`, `test`, and `chore`.

Create one commit per command after checking its staged content. Leave publishing, amending, and history rewriting to explicit instructions. Report the hash, subject, and working tree status in Italian.
