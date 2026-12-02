# Quickstart: manual publishing

1. `npm run test:coverage` passes (service, queue, auth, resolve, history and toolbar logic).
2. Local service against the real Senda folder, both targets as branches of a scratch repo:
   `node src/serve.js --sites sites.json --port 8787`.
3. `npm run build:extension`; load `extension/` unpacked in Chrome; set the service URL in
   the extension options; sign in.
4. Open a Senda article Doc: the toolbar appears. Preview → the page opens on the preview
   target within 1 minute. Publish → confirmation → live branch updated.
5. Second account with view access: Preview only. No access: no toolbar actions, refused.
6. Press Publish from two windows at once: one run, both show its result.
7. History lists the requests with requesters and outcomes.
