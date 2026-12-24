# Troubleshooting

Start with `node doctor.mjs`. For the full engine log, the user adds `DEBUG=1` to `.env` and restarts the bridge. The log then includes phone numbers: do not share it without cleaning it.

| Symptom | Likely cause and what to do |
|---|---|
| `engine url failed` with 401 or 403 | Wrong token or inbox ID, or an access level without permission. Redo `setup.mjs` or ask the account owner |
| WhatsApp shows as `disconnected` | The inbox lost its pairing. Scan the QR again |
| Engine never reaches `pronto` | No internet for the browser, a firewall blocking UDP, or more than 8 devices on that inbox. The bridge restarts the page by itself every 2 minutes |
| `replaced` | Another copy took the place. Run a single bridge per number |
| Incoming call rings and the agent does not answer | The caller is not in `ALLOWED_NUMBERS`. The log says `left for the phone` |
| `Cartesia session 401 / 404 / 429` | Wrong key / wrong agent ID / too many calls at once or no credits |
| Agent mishears, or cuts the person off | Look at `caller audio`: many late packets mean a poor network or a busy machine. Close heavy programs, try a cable or another machine |
| Slow answers | See `latency` in the log. Around 1 s or less is fine. Try a faster model |
| Agent never hangs up | Check that `system_tools.end_call` is in `agent/config.json`, then publish. The call also ends after 20 s of silence |
| `not calling: ...` | One of the built-in rules. The message says which one |

## Outgoing call stays on "connecting" after it is answered

Search the log for `reason=enc`. It means a device refused the call's encryption key; it is not a slow network. What is known:

- It happened to one number, repeatedly, while incoming calls from that same number worked.
- Restarting the bridge did not fix it. Receiving a message from that person first did not fix it either.
- The network checks were fine at the time.

Next steps, in order: try another destination phone, to learn whether it is one contact or all of them; try with the destination's linked devices (WhatsApp Web, tablet) disconnected; check for a newer `@orkesio-labs/sdk-calls`; report it to Orkesio support with the time of the call and the log line. Meanwhile, offer by message that the person calls the number instead.
