# Install and use SUPPLYGUARD offline

## Install on a phone

Open the production app using an HTTPS URL that your phone can reach. For a desktop smoke test, run `docker compose up --build` and use `http://localhost:3000`. The installed app opens on the production desk (`/desk`); the landing page is `/`. On the phone, `localhost` points to the phone itself.

If the app is still running locally on your PC, use Tailscale Serve for a private HTTPS address. Connect the PC and phone to the same Tailscale network, then run this in an Administrator PowerShell window on the PC.

```powershell
tailscale serve --bg http://127.0.0.1:3000
```

If Tailscale prompts you to enable Serve, follow its approval link. Open the HTTPS URL printed by the command on your phone while Tailscale is connected. Use the same URL for future updates. Keep the PC and Docker app running for the first install and for online features.

- **Android:** Open the URL in Chrome. Tap **Install SUPPLYGUARD** if shown, or use **⋮ → Install and create shortcut → Install**.
- **iPhone or iPad:** Open the URL in Safari. Tap **Share → Add to Home Screen**, turn on **Open as Web App** if shown, then tap **Add**.
- Launch **SUPPLYGUARD** from the home screen while you are still online. Wait for **Available offline** before testing a disconnected launch.

## Install the field recorder

For the shared pilot, open `/controller` on a desktop and sign in with the configured controller key. In **Enroll and manage field phones**, create a Warehouse or Production invitation. Open `/field` on the phone over the same HTTPS origin and install **SupplyGuard Field** using the browser’s home-screen option. Open the installed app, then paste the 48-character code from the end of the controller's link into **Enrollment code**. Installing first keeps enrollment in the installed app’s storage, including on phones that isolate home-screen app data.

The field app queues confirmed typed updates on the phone when the network is unavailable. They appear as **Waiting to sync** until the server acknowledges them. Keep the app open when reconnecting, or reopen it to retry. Recording and transcription require a connection in the shared pilot.

## Check offline use in the local demo

1. Open the app online and wait for its offline status. Close the app or browser tab.
2. Turn off Wi-Fi and mobile data. Open the home-screen app.
3. As Owner in Harbour Precast Works, type “Cement is three days late.” Verify the shortfall and both at-risk orders. For the quantity confirmation path, log a typed receipt and confirm it.
4. Reload. The saved update, active mock workspace, and speaker profile should still be there. Run the offline demo separately if you want to reset the scenario.

Offline mode uses browser-local workspace data and local extraction. The dashboard, typed updates, risk simulation, and scripted demo are available. Wispr, cloud extraction, and live ERP reads require an internet connection. Clearing site data or browser eviction may remove offline availability and local history.

## Build and update behavior

`npm run build` renders install icons and generates a service worker tied to the Next.js build. It prepares the public dashboard HTML, manifest, icons, and static assets before taking control. The worker bypasses API requests, authenticated requests, other pages, and server-component requests. Local workspace history remains in browser storage.

The app offers **Update and reload** when a newly downloaded build is waiting. Finish any recording, pending confirmation, typed draft, onboarding form, or demo first. Tabs that did not request the update keep their current input until the user reloads them. Keep development and production tests on different local ports so a production service worker does not serve its cached dashboard during development.

Use the same HTTPS origin for version updates. Moving to a different hostname, scheme, or port creates a separate installation and browser storage. The Docker runtime copies the generated `public` files alongside Next.js static assets.
