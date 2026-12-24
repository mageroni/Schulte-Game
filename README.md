# Schulte Game

A daily number-finding game inspired by Schulte tables. Select the numbers in the requested order before the per-number timer expires. The 20 levels grow from 3×3 to 7×7, with less time per number, alternating reverse order, rotating sections, and fewer allowed mistakes. Replay any unlocked level to earn more points.

Complete a level on consecutive **UTC days** to build a streak. Each third distinct day played earns one streak freeze, up to two. With automatic protection enabled, a freeze is used when exactly one day is missed; a longer gap resets the streak. No purchases are needed. The displayed streak updates on the next completed level.

## Run locally

Serve this directory over HTTP (for example, `python3 -m http.server 8000`) and open `http://localhost:8000`. Run the game logic tests with `npm test` (Node.js required). Guest progress is stored only in the current browser and may be lost if its data is cleared.

## Account sync (optional)

The static game works without configuration. To enable Google sign-in and sync across devices:

1. Create a Firebase project and register a web app. Put its web configuration in `firebase-config.js`. This configuration is public, not a server credential; never commit service account keys.
2. Enable Google under Authentication → Sign-in method. Add your Pages hostname (for example, `mageroni.github.io`) to Authentication → Settings → Authorized domains. Add `localhost` for local testing.
3. Create a Cloud Firestore database and publish the rules in `firestore.rules`. These restrict each user's document to that user. The game stores progress in `users/{uid}`. Scores are client-controlled and are not suitable for a trusted leaderboard.
4. Deploy the changed configuration. Sign-in requires a network connection and a browser that permits the Google sign-in popup.

Guest and signed-in progress are separate; signing in does not migrate guest progress. A sync failure blocks further play and sign-out until saving succeeds; retry with the displayed button. If loading fails, reconnect and reload the page to avoid overwriting cloud data.

## GitHub Pages

In the repository's Settings → Pages, select **GitHub Actions** as the source. After changes are merged into `main`, the included workflow publishes the site; it can also be started manually from the Actions tab. The owner must enable Pages and configure Firebase as above; simply publishing the static files does not create an authentication service.
