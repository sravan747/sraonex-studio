# Security Summary

**Reviewed Files**: 7 (`server.ts`, `server/collabServer.ts`, `desktop/main.cjs`, `src/components/SupportModal.tsx`, `src/components/DownloadPortal.tsx`, `src/components/download/InstallWizardModal.tsx`, `src/utils/interpolation.ts`)
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Session Signing Secret | `server.ts` | 306 | Cookie signing secret fell back to a slice of `GEMINI_API_KEY` when `SESSION_SECRET` was unset. | Medium | Fixed | Removed API key reuse so signing always uses `SESSION_SECRET` or a dedicated random 32-byte key in memory. |
| Production Error Details & Headers | `server.ts` | 440, 576 | Production responses did not send a strict Content-Security-Policy header and returned raw SDK errors on HTTP 500. | Medium | Fixed | Added a strict production Content-Security-Policy header and replaced raw 500 messages with a generic error in production. |
| Rate-Limiter Memory Growth | `server.ts` | 310 | In-memory IP rate-limit map never pruned expired entries during long uptimes. | Low | Fixed | Added automatic cleanup of expired entries when map size grows past 500. |
| WebSocket Origin Check | `server/collabServer.ts` | 264 | Allowed wildcard `*` in `COLLAB_ALLOWED_ORIGINS` and accepted upgrades when the host header was missing. | Medium | Fixed | Removed wildcard origin matching and rejected upgrades that lack a valid host header when an `Origin` is present. |
| Room Creation & Passcode Rate Limiting | `server/collabServer.ts` | 347, 425 | `room:create` and `room:join` had no per-connection throttle, allowing rapid room creation or repeated passcode guesses. | Medium | Fixed | Added a limit of 8 create/join attempts per 15 seconds per connection and clamped `currentTime` to `0–600`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys (BYOK) | `server.ts` | User-supplied Gemini API keys are validated for format, used per-request only, and never logged, cached, or saved on the server. |
| File Download Confinement | `server.ts` | `/downloads/:filename` enforces a strict filename regex, extension allowlist, `path.resolve` boundary check, `Content-Disposition: attachment`, and `X-Content-Type-Options: nosniff`. |
| Support Payment Privacy | `src/components/SupportModal.tsx` | Displays the QR image only with zero exposed UPI ID text; external coffee link URLs are restricted to `http:` / `https:`. |
| Desktop Sandbox | `desktop/main.cjs` | Runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, loopback-only `127.0.0.1` server, explicit CSP, and HTTPS-only external link handling. |
| Prompt & Scene Validation | `server.ts` | Rejects non-scene UI modification prompts and validates/clamps every coordinate, color hex, rig type, aspect ratio, and actor pose before sending back to the client. |
| Dependencies | `bun.lock` | `bun audit` found 0 high/critical runtime issues and 4 moderate advisories solely inside build-time `vite-plugin-pwa > workbox-build > glob/minimatch` tooling (not executed in the browser or runtime server). |

---

## PoC Verification

### 1. Path Traversal on `/downloads/:filename`

#### Summary
| Field | Value |
|---|---|
| Issue Type | Path Traversal Guard |
| Impact | High (prevented) |
| Affected File | `server.ts:590` |
| Test Scenario | `GET /downloads/..%2Fpackage.json` |

#### How It Was Fixed
Strict filename allowlist regex rejects `..`, slashes, and non-allowlisted extensions before resolving paths strictly inside the `downloads` directory.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request arrives at `/downloads/..%2Fpackage.json` | Decoded param `../package.json` enters handler |
| 2 | Checked by regex `/^[a-zA-Z0-9._-]{1,120}$/` and `.includes('..')` | Fails validation |
| 3 | Final result | **HTTP 400 — Handled Safely** |

#### Conclusion
**Fix Verified** - Live test confirmed `GET /downloads/..%2Fpackage.json` returns HTTP `400` with no filesystem read.

### 2. Rapid Room Passcode Guessing & Wildcard WebSocket Origins

#### Summary
| Field | Value |
|---|---|
| Issue Type | Origin Restriction & Connection Throttling |
| Impact | Medium |
| Affected File | `server/collabServer.ts:264, 347, 425` |
| Test Scenario | Cross-origin WebSocket upgrade with `COLLAB_ALLOWED_ORIGINS=*` or >8 rapid `room:join` passcode attempts inside 15 seconds. |

#### How It Was Fixed
Removed wildcard `*` origin acceptance, rejected origin upgrades without a valid host header, and added a per-socket sliding window limit of 8 attempts per 15 seconds on `room:create` and `room:join`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Cross-origin upgrade hits `isOriginAllowed(req)` | Checks exact origin allowlist or matching `Host`/`X-Forwarded-Host` |
| 2 | 9th `room:join` arrives within 15 seconds | `checkRateLimit(authAttempts, 8, 15_000)` returns `false` |
| 3 | Final result | **HTTP 403 / Rate-limit error message — Handled Safely** |

#### Conclusion
**Fix Verified** - Wildcard origins are ignored and rapid room join/create bursts are blocked cleanly.

### 3. Production Session Secret & Error Handling

#### Summary
| Field | Value |
|---|---|
| Issue Type | Secret Separation & Safe Error Responses |
| Impact | Medium |
| Affected File | `server.ts:306, 440, 576` |
| Test Scenario | Running with `GEMINI_API_KEY` set and `SESSION_SECRET` unset, or triggering an unexpected 500 error in production. |

#### How It Was Fixed
`SESSION_SECRET` no longer reads `GEMINI_API_KEY`, production responses include a strict Content-Security-Policy header, and unexpected errors return a generic message in production.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Server initializes `SESSION_SECRET` | Generates an independent 32-byte random key when `SESSION_SECRET` is unset |
| 2 | Production request completes | Includes `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Cross-Origin-Resource-Policy: same-origin` |
| 3 | Final result | **API key isolated & internal details kept private** |

#### Conclusion
**Fix Verified** - Live checks confirmed all security headers are active and `x-powered-by` is disabled.
