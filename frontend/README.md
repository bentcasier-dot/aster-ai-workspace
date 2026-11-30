# Aster

A personal Windows desktop workspace for Ollama and optional OpenAI, Anthropic, and Google Gemini API accounts.

## Run in development

1. Install Node.js and [Ollama](https://ollama.com/).
2. Run `npm install` once in this folder.
3. Pull an Ollama model (for example `ollama pull qwen2.5:7b`) and start Ollama.
4. Run `npm run dev`.

In Settings, add optional cloud API keys and test the connection to load their model lists. Keys are stored through Electron `safeStorage` (Windows protected storage); the renderer never reads saved keys. Cloud prompts go to the selected provider.

## Build the Windows app

Run `npm run package:win`. The runnable app is `release/win-unpacked/Aster.exe`; keep the neighboring runtime files with it. Ollama is optional when using cloud providers.

## Included

- General and project conversations; persistent history, rename, delete, edit/resend, regeneration, stop, model switching, Markdown and code highlighting.
- Ollama discovery and streaming, plus OpenAI, Anthropic and Gemini model lists and streaming.
- Local text/source, PDF, DOCX and vision-model image attachments (5 MB per file).
- Project folder browser, instructions, filename/content search, file preview/edit, and a coding-agent mode with read/list/search/write/delete/terminal tools. File changes, deletes and every terminal command require a confirmation dialog; edits show a before/after preview.
- SQLite-backed app metadata and a light/dark appearance toggle. Dark mode uses the charcoal/orange palette.

## Limits

- The coding agent can stop when its selected model does not support function calling; its tool rounds are capped at eight. Image attachments are not available in agent mode.
- Project text reads are capped at 500 KB; attachment extraction is local and capped at 120,000 characters. Scanned PDF OCR is not included.
- SQLite stores app metadata as a single local state record. Provider keys are stored separately using Windows protected storage.
- This is a personal single-user app. No login, sync, team features, hosted backend, or external project-file database is included.
