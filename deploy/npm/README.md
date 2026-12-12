# Cue Sheet on Ugreen Docker with Nginx Proxy Manager

This adds the Home banner to Jellyfin Web 10.11 through a proxy host. Replace jellyfin.example.com with your domain. Direct connections to the NAS port and clients with a bundled interface skip this change. No container rebuild, API key or database change is needed.

## Before saving

- In Proxy Hosts, edit jellyfin.example.com. Save a copy of Advanced and record the existing switches. Keep a direct LAN link to Jellyfin and separate access to the NPM admin UI for recovery.
- **Stop if Access List is anything other than Publicly Accessible, or if you use custom authentication, IP restrictions or per-location security rules.** New exact locations can bypass controls in the default location. Keep all protections enabled and adapt the configuration first. Jellyfin's own login stays enabled.
- This assumes standard NPM with conf.d/include/proxy.conf, the Nginx sub_filter module, no Jellyfin base path prefix and no overlapping custom locations. Keep Cache Assets off. Use a private test host first if available.
- Keep the existing ElegantFin CSS followed by cue-sheet.css in Jellyfin Branding. This package adds the banner JavaScript and adaptive layout CSS. Only install trusted scripts since they run with the signed-in user's access.

## Build

From the repository root run `python3 deploy/npm/package.py /tmp/cue-release` with a fresh destination. Use the generated configuration and check script in that folder. The repository copies are templates.

## Install

1. In Docker, select the **Nginx Proxy Manager** container and find the host folder mapped to /data under its volume settings. On the machine running NPM, use File Manager to create cue-sheet inside that folder. If using a named volume, use Docker's volume tools instead. Do not expose the whole data directory.
2. Copy both generated JS and CSS files into that folder. Preserve their versioned filenames.
3. Replace any prior Cue Sheet rules with the generated advanced.conf, or append its contents to the Advanced tab of that one proxy host. Save and check it stays Online. Leave the forwarding destination, SSL and WebSocket settings intact.
4. Open https://jellyfin.example.com/web/ in a private browser window and sign in. Check Home, Favorites, playback and resume. Hover or focus the banner to pause rotation. No eligible unwatched movies with artwork means no banner.
5. Optionally run `sh check.sh https://jellyfin.example.com` in the output folder on your Mac. It checks both asset checksums and both HTML URLs without signing in. It cannot validate your library or signed-in appearance.

## Recovery and updates

If the proxy goes offline or playback changes, restore the saved Advanced text and switches, save and reload in a fresh window. Remove the copied JS and CSS after reverting. Jellyfin itself stays unchanged.

If the check passes but the banner is missing, inspect browser Network and Console for cached HTML, blocked scripts, missing CSS or Cue Sheet warnings. Keep content security policy enabled. Retest after Jellyfin or NPM updates. This version is pinned. A future release needs a new filename, matching configuration and updated checksum.
