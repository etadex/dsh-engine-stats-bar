# engine-stats-bar

A thin activity line above the DeepSeek Harness composer: the local engine's
prefill / thinking / answering / tool-call phases, token numbers and a slim
progress bar, styled from the DSH theme tokens. The bar lives in the
`conversation.input.dock` slot at order 15 - between the goal card and the
queued-messages panel - so it never overlaps the queue and never adds a stray
gap (the DSH dock contract gives the queue wrapper the only negative margin,
against the composer).

Two data sources, switched in the settings card:

- **Strata** - polls `/metrics` (live state, phase, prompt read/total,
  generated tokens, tok/s).
- **seppia** - polls `/v1/stats` for the idle picture (context, VRAM, drafter)
  and `/admin/requests` on the admin port (`--admin-port`, default 8082) for
  live phases (`queued` / `prefill` / `decode`), prefill progress
  (`prefill_done` / `prefill_total`) and the live rate. Without the admin
  listener it falls back to counter movement from `last_request`.

## Install

Clone or copy this folder to a permanent place (a `dsh-plugins` folder in the
user profile root works well: stable path, outside cloud sync, no spaces):

```
git clone https://github.com/etadex/dsh-engine-stats-bar.git <your-folder>/engine-stats-bar
```

Then DSH → Plugins → Add plugin → absolute path to the `engine-stats-bar`
folder → full app restart. Client-side changes of a linked plugin reach the
desktop app only after a full restart; the Node half and config rows hot-reload
on a profile-patch touch.

## Settings

The plugin page carries: Engine (Strata / seppia), Engine URL, Admin URL
(seppia admin port), engine key and key reference, polling period and
timeouts, bar text size, language (auto / en / ru / zh), token-number and
tool-name toggles. Everything is saved to `engine-stats-bar.settings.json`
next to the package; that file holds the real engine key and is gitignored -
never commit it.

## Repository

This folder is the source of truth: changes are committed here and installed
from here (the profile links the folder with `link:`). Keep the settings file
out of commits; everything else belongs in git.

Версия 1.0.0. Лицензия MIT.