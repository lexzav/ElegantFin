# Cue Sheet on Jellyfin Web

This branch layers Cue Sheet over the fork’s ElegantFin CSS. It targets the Jellyfin Web 10.11 Home controller. Movies, details, favorites, playback and Continue Watching use Jellyfin’s native views. The featured banner uses the signed-in account’s library access and watch history. It takes up to four random unplayed movies with artwork from a sample of 48, skipping titles with playback progress. If none qualify, Home shows its usual rows.

## Artwork and layout

The banner tries a second backdrop when the first is narrow, small or unavailable. Portrait layouts prefer a compact backdrop with a horizontal thumbnail strip. A missing or unsuitable backdrop falls back to the full poster beside the title when available.

Landscape screens at least 1040 by 540 CSS pixels expand the selected film and show up to six lines of its Jellyfin overview, or eight from 1450 pixels wide. Shorter or narrower screens keep image tiles. Check both sides of each breakpoint, a title with no overview and a poster-only movie when testing.

## Try it in one browser tab

1. From this worktree run `python3 preview-cue.py > /tmp/cue-preview.js`.
2. Open your server in Chrome or Edge, sign in and go to Jellyfin Home. In Developer Tools, open **Sources → Snippets → New snippet**.
3. Paste the contents of the generated file into the snippet and run it with Command+Enter or Ctrl+Enter. The script adds styles and the banner in that tab. Reload to restore the server’s configured appearance. Compare with an untouched tab on the same server.

To test history, start a movie, return to Home, then reload and run the preview again. Check that partially played movies are excluded from the featured rail. Hover or focus the banner to pause the ten-second countdown. Reduced motion disables rotation.

## Test across Jellyfin Web clients

Copy the four files below from `Theme/` to a `cue-sheet/` directory beside your served Jellyfin Web `index.html`. Back up that HTML file and add these lines before its closing head tag, preserving the order.

```html
<link rel="stylesheet" href="./cue-sheet/ElegantFin-jellyfin-theme-build-latest-minified.css">
<link rel="stylesheet" href="./cue-sheet/cue-sheet.css">
<link rel="stylesheet" href="./cue-sheet/cue-adaptive.css">
<script defer src="./cue-sheet/cue-sheet.js"></script>
```

Use a test web client or staging server first. An existing server CSS import can override this theme. Save that setting before disabling duplicate theme imports. Custom CSS alone can style the UI but cannot query watch history or insert the banner. Web assets may be replaced on server upgrades. Clients with their own native UI or bundled web client may use different assets.

Restore the backed-up HTML and any previous custom CSS to roll back. No API key or watch-history writes are needed.

For Docker behind Nginx Proxy Manager, see the [proxy installation and rollback guide](deploy/npm/README.md).
