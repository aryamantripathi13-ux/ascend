# ASCEND

Offline-first fitness and CFA Level I tracker. Plain HTML, CSS and JavaScript, no dependencies. All data stays on the device (IndexedDB).

```powershell
node test/test.mjs
```

```powershell
node scripts/build.mjs
```

```powershell
node scripts/serve.mjs
```

- `app/` is the source. `dist/` is the built site (publish this folder).
- The build stamps the service worker with a content hash, so every release shows "Update available".
- Changing the shape of saved data: bump `SCHEMA_VERSION` in `app/js/state.js` and add a `MIGRATIONS` step.
- CFA module names and weights come from CFA Institute's 2027 Level I topic outlines (`app/js/content.js`).
