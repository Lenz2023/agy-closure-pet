# agy-closure-pet

Antigravity port of [fengshiyangrouguan/dsh-closure-pet](https://github.com/fengshiyangrouguan/dsh-closure-pet) (MIT; art/audio personal-use only, see NOTICE.md).

The original is a DeepSeek Harness (DSH) web-client plugin. Here the unchanged front-end (transparent WebM animations, state machine, bubbles, voice, Ark Pixel font, drag/snap, right-click settings panel, hardware plate, editable dialogues) is bundled and injected into the Antigravity window over its local DevTools port (like agy-wallpaper-engine). A sidecar serves state/config/assets on loopback.

## Event mapping
| DSH source | Antigravity port |
| --- | --- |
| agent/assistant-stream, agent/status | `ListConversations` runState polled every 1s -> think animation while any conversation runs |
| turn/end | RUNNING -> IDLE (completed) / CANCELLING -> IDLE (interrupted) |
| peak/valley notices, hardware plate, settings, dialogues | unchanged (sidecar) |
| tools/result, agent/error, approvals, DeepSeek balance/billing | not exposed by Antigravity; not ported |

Settings persist in `~/.gemini/config/agy-closure-pet/.dshcl.json`.

## Install
```powershell
npm install; npm run build:client; npm run install:plugin
```
Needs Antigravity started with a DevTools port (`DevToolsActivePort` present). Uninstall: `npm run uninstall:plugin -- --purge-data`.
