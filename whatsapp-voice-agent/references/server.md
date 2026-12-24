# Running on a server

Do this only after calls work well on the user's computer. In the original project, audio got worse on a small shared server, and it was not established whether the machine or an audio bug since fixed was to blame. So compare the same test call in both places before switching.

Pick a Linux machine with a modern desktop-class browser available, at least 2 free CPU cores and 2 GB of free memory, outgoing UDP allowed, and as close as possible to the callers.

1. Install Node.js 20.11+ and Google Chrome. Create a normal user for the bridge: Chrome's sandbox does not run as root, and turning it off is not worth the risk.
2. Copy the project without `.env`, `node_modules`, `browser-profile` and `calls`. Run `npm install`, then have the user run `node setup.mjs` on the server.
3. Run `node doctor.mjs`.
4. Create `~/.config/systemd/user/whatsapp-voice-bridge.service`, adjusting the paths:

```ini
[Unit]
Description=WhatsApp voice bridge
After=network-online.target

[Service]
WorkingDirectory=%h/whatsapp-voice-bridge
ExecStart=/usr/bin/node server.mjs
Restart=always
RestartSec=5

[Install]
WantedBy=default.target
```

5. `systemctl --user daemon-reload && systemctl --user enable --now whatsapp-voice-bridge`, then `sudo loginctl enable-linger $USER` so it survives logout.
6. Follow it with `journalctl --user -u whatsapp-voice-bridge -f`.

Stop the copy on the computer first: only one bridge should run per number.

The bridge listens on 127.0.0.1 only. Do not open its port or put it behind a public proxy; to control it, use `call.mjs` over SSH.
