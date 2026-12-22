# Evaluation Workflow & Contributing Guidelines

This document outlines clean commit hygiene, scoped diff practices, and security guidelines when contributing to or evaluating **TLDCheap** with AI coding assistants.

---

## Commit Hygiene & Scoped Diffs

1. **Atomic Commits**: Keep pull requests and commits small, focused, and scoped to a single feature or fix.
2. **Descriptive Messages**: Use conventional commit headers (e.g., `feat: add WhatsApp pre-filled handoff`, `fix: enforce dark mode initial boot`).
3. **No Unrelated Formatting**: Avoid mass refactoring or whitespace scrubbing in files unrelated to your task.

---

## Security & Secret Management

- **Never Commit Secrets**: Ensure `.env` is listed in `.gitignore` and never committed to version control.
- **Use `.env.example`**: Always provide dummy placeholder keys in `.env.example` for required configuration variables.
- **Isolated AI Sessions**: When using AI coding agents or terminal execution environments, verify that personal API keys or cloud tokens are scoped securely and not hardcoded into source files.
