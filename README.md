<p align="center"><img src="frontend/brand/aster-logo.svg" alt="Aster" width="340"></p>

<p align="center">A personal desktop workspace for local Ollama models and optional cloud AI providers.</p>

<p align="center"><a href="https://github.com/bentcasier-dot/aster-ai-workspace/releases/latest/download/Aster-Setup-1.0.0.exe">Download installer</a> · <a href="https://github.com/bentcasier-dot/aster-ai-workspace/releases/latest/download/Aster-Portable-1.0.0.exe">Download portable app</a> · <a href="https://bentcasier-dot.github.io/aster-ai-workspace/">Project page</a></p>

## See Aster

| General chat | Dark mode |
| --- | --- |
| ![Aster general chat](docs/screenshots/chat-light.jpg) | ![Aster dark mode](docs/screenshots/chat-dark.jpg) |

| Project workspace | Light appearance |
| --- | --- |
| ![Aster project workspace](docs/screenshots/project-workspace.jpg) | ![Aster light appearance](docs/screenshots/chat-light.jpg) |

## What it does

- Chat with Ollama models or connect an OpenAI, Anthropic, or Google Gemini API key.
- Keep conversations and settings on this PC; Windows protects saved provider keys.
- Open a local project folder, search its files, add project instructions, and ask the coding agent to inspect or change code.
- Review and approve file changes, deletions, and terminal commands before they run.
- Attach common text/source files, PDF, DOCX, and images supported by the selected vision model.
- Switch between light and charcoal dark mode with an orange accent.

## Downloads

- **Installer:** [Aster Setup 1.0.0]([https://github.com/bentcasier-dot/aster-ai-workspace/releases/latest/download/Aster-Setup-1.0.0.exe](https://github.com/bentcasier-dot/aster-ai-workspace/releases/download/v1-0-0/Aster.Setup.exe)) — standard Windows setup with Start menu and desktop shortcuts.
- **Portable:** [Aster Portable 1.0.0]([https://github.com/bentcasier-dot/aster-ai-workspace/releases/latest/download/Aster-Portable-1.0.0.exe](https://github.com/bentcasier-dot/aster-ai-workspace/releases/download/v1-0-0/Aster.Portable.exe)) — one executable; no installation step.

Cloud providers require API keys and may charge for API usage. Ollama can be used without cloud keys. Aster is not code-signed, so Windows may show its standard first-run publisher notice.

## Start with Ollama

1. Install [Ollama](https://ollama.com/) and pull a model, for example `ollama pull qwen2.5:7b`.
2. Start Ollama and open Aster.
3. Pick the discovered model at the top of a chat.
4. To try project tools, open the included [`demo-project`](demo-project/) folder from **Projects** and enable **Coding agent**. A tool-capable model is required.

To use a cloud provider, open **Settings**, paste your own API key, and choose **Save & test**. Keys stay in Windows-protected storage; prompts sent to a cloud model go to that provider.

## Build from source

Requirements: Node.js and Windows. From `frontend/` run:

```powershell
npm install
npm run dev
```

To create both Windows downloads:

```powershell
npm run package:win
```

The installer and portable executable are created in `frontend/release-published/`.

## Project page

The static site in [`docs/`](docs/) is published by GitHub Actions. Once the repository is created, enable GitHub Pages with **GitHub Actions** as the source. The workflow deploys the site from `docs/` whenever it changes on `main`.

## Notes

- PDF text extraction does not perform OCR on scanned pages.
- Image attachments work in chat when the selected model supports vision; agent mode currently accepts text and source files.
- Coding-agent tool calls are capped at eight steps. Tool support varies by model.
- Project file reads and attachments have size limits. Files stay in their original folders; Aster stores only conversation and app metadata in its local SQLite database.
- Aster is a single-user local app. It has no accounts, cloud sync, hosted backend, or team features.
