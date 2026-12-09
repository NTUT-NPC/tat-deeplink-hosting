# Tattoo and TAT deep-link hosting

Cloudflare Worker for [Tattoo's](https://github.com/NTUT-NPC/tattoo) Android App Links and iOS Universal Links. Currently supports `/campus-map`.

| Flavor | Link host | Downloads |
| --- | --- | --- |
| Staging | `tattoo.ntut.app` | `https://ntut.app/beta` |
| Production | `tat.ntut.app` | `https://ntut.app/` |

Browser landing pages use `ntut.app/open/tattoo` for staging and `ntut.app/open/tat` for production. **Open in app** keeps the original path and query; only paths registered by the installed app can open natively.

Association files live in `staging/` and `production/` and are served under `/.well-known/`. Pushes to `main` deploy automatically through Cloudflare Workers Builds.
