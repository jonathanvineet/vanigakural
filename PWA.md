# Install and use SUPPLYGUARD offline

## Install

Open the production app over HTTPS. For a desktop smoke test, run `docker compose up --build` and use `http://localhost:3000`. A phone accessing the computer over the LAN needs an HTTPS URL for full PWA support.

- In browsers that expose an install prompt, use **Install SUPPLYGUARD** or the browser’s install menu.
- On iPhone or iPad, open Safari’s **Share** menu and choose **Add to Home Screen**.
- Wait for **Available offline** before testing a disconnected launch.

## Check offline use

1. Open the app online and wait for its offline status. Close the app or browser tab.
2. Turn off Wi-Fi and mobile data. Open the home-screen app.
3. As Owner in Harbour Precast Works, type “Cement is three days late.” Verify the shortfall and both at-risk orders. For the quantity confirmation path, log a typed receipt and confirm it.
4. Reload. The saved update, active mock workspace, and speaker profile should still be there. Run the offline demo separately if you want to reset the scenario.

Offline mode uses browser-local workspace data and local extraction. The dashboard, typed updates, risk simulation, and scripted demo are available. Wispr, cloud extraction, and live ERP reads require an internet connection. Clearing site data or browser eviction may remove offline availability and local history.

## Build and update behavior

`npm run build` renders install icons and generates a service worker tied to the Next.js build. It prepares the public dashboard HTML, manifest, icons, and static assets before taking control. The worker bypasses API requests, authenticated requests, other pages, and server-component requests. Local workspace history remains in browser storage.

The app offers **Update and reload** when a newly downloaded build is waiting. Finish any recording, pending confirmation, typed draft, onboarding form, or demo first. Tabs that did not request the update keep their current input until the user reloads them. Keep development and production tests on different local ports so a production service worker does not serve its cached dashboard during development.

Use the same HTTPS origin for version updates. Moving to a different hostname, scheme, or port creates a separate installation and browser storage. The Docker runtime copies the generated `public` files alongside Next.js static assets.
