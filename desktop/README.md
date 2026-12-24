# Sraonex Studio Desktop (Windows · macOS · Linux)

This folder packages the Sraonex Studio web app into hardened, offline-first native installers using Electron.

## Security Design
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`.
- Bundled `dist/` is served from an internal loopback-only server (`127.0.0.1` ephemeral port) with path-traversal protection and strict Content Security Policy headers.
- External links open in your OS browser only when using `https:`.
- No API keys or secrets are embedded in the binary. Optional Gemini BYOK keys stay strictly inside the user's local device storage.

## Option A — Build Automatically on GitHub Actions (Recommended, Free)
1. Push this project to a GitHub repository.
2. Create and push a version tag:
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
   Or trigger **Actions > Build Desktop Installers > Run workflow** manually.
3. GitHub Actions builds real installers for:
   - **Windows**: `.exe` (NSIS installer) and Portable `.zip`
   - **macOS**: `.dmg` and `.zip` (Apple Silicon `arm64` + Intel `x64`)
   - **Linux**: `.AppImage` and `.deb`
4. It automatically generates `SHA256SUMS.txt` and attaches every installer to a **GitHub Release**.
5. Copy the release download base URL (for example `https://github.com/YOUR_USER/YOUR_REPO/releases/download/v1.0.0`) and set it as `VITE_RELEASE_BASE_URL` when hosting the web Download Portal (`/download`).

## Option B — Build Locally on Your Computer
```bash
# 1. Build the web bundle from the project root
npm install
npm run build

# 2. Install desktop builder tools inside desktop/
cd desktop
npm install

# 3. Build for your current OS
npm run dist:win    # Windows (.exe + .zip)
npm run dist:mac    # macOS (.dmg + .zip)
npm run dist:linux  # Linux (.AppImage + .deb)
```

Outputs are saved to `desktop/release/`.

## Optional Code Signing & Notarization (Removes OS Warnings)
Add these encrypted secrets in **GitHub Repository > Settings > Secrets and variables > Actions**:
- **Windows**: `CSC_LINK` (base64 `.pfx` code-signing certificate) & `CSC_KEY_PASSWORD`
- **macOS**: `CSC_LINK` (Developer ID `.p12`), `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`

Never commit certificate files or passwords to Git.
