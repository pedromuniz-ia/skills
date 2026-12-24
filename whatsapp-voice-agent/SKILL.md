---
name: whatsapp-voice-agent
description: Builds and runs an AI voice agent that answers and places real WhatsApp voice calls, by bridging an Orkesio inbox (WhatsApp) to a Cartesia Managed Agent (voice AI). Ships the complete tested bridge code, a call-script template in Brazilian Portuguese, a guided setup and a diagnosis tool. Use whenever the user wants an AI to talk on WhatsApp calls, or mentions "ligação por IA no WhatsApp", "agente de voz", "robô que liga", "atender ligação com IA", "ponte de voz", Orkesio calls, or Cartesia with WhatsApp, and also to fix or improve a bridge already installed (choppy audio, stuck on "connecting", agent sounds pushy), even if they do not name the skill.
compatibility: Needs a computer or server with a shell, Node.js 20.11+, and Chrome or Edge. Run it from Claude Code; a chat without terminal access can only help with the script.
---

# WhatsApp voice agent

The person calls (or is called by) a normal WhatsApp number and talks to an AI voice.

```
WhatsApp  <->  Orkesio call engine (in a headless Chrome/Edge page)  <->  local bridge  <->  Cartesia agent
```

Talk to the user in their language (the texts here assume Brazilian Portuguese), in short plain sentences, one step at a time. Most users of this skill are not developers: run the commands yourself and only hand them what truly needs them.

## What the user must do personally

- **Paste keys.** They run `node setup.mjs` in their own terminal; it hides the keys and saves them in `.env`. Do not ask for a key in the chat, and do not open or print `.env`: chats are stored and shared, and a leaked Orkesio token lets anyone read and send that WhatsApp's messages.
- **Pair the WhatsApp** by QR code, on their phone.
- **Approve anything that costs money** (a Cartesia plan or credits) or **that rings a real person**.

## Set it up

1. **Accounts.** Read `references/accounts.md` and confirm the user has: their own Orkesio inbox, connected and separate from other people's; a Cartesia account of their own; a voice they may use. If someone lent them an Orkesio account, that file explains what the owner has to hand over, and what they should not.
2. **Copy the project.** Copy `assets/bridge/` to a permanent folder the user chooses (not inside the skill), then `npm install` there. All commands below run in that folder.
3. **Settings.** The user runs `node setup.mjs` in their terminal. They can leave the agent ID empty for now.
4. **Script.** Read `references/script.md`, interview the user briefly, and fill `agent/instructions.md` and `agent/config.json`. `node agent.mjs check` lists what is still blank.
5. **Publish the agent.** `node agent.mjs create` creates it in their Cartesia account and saves its ID. Later changes: `node agent.mjs update "what changed"`; they go live at once and Cartesia keeps the old versions. Have the user talk to it in the browser link first: fixing the script there is much faster than over WhatsApp.
6. **Check.** `node doctor.mjs` tests every connection without calling anyone. Fix each `FALTA` before going on.
7. **Run.** Start `node server.mjs` in the background and wait for `engine pronto` in the log.
8. **First call: the user calls the number.** From the personal phone listed in `ALLOWED_NUMBERS`, by WhatsApp. Start with an incoming call because it is the path proven to work; see the limits below. Then read the log together: `[user]` and `[assistant]` lines, `latency`, and `caller audio`.
9. **Improve.** Ask where it sounded strange, change one thing, publish, call again. Expect several rounds; the first script is rarely good.

## Commands

| Command | What it does |
|---|---|
| `node doctor.mjs` | Checks settings and connections |
| `node server.mjs` | Runs the bridge (Ctrl+C stops it) |
| `node call.mjs status` | Engine state |
| `node call.mjs dial 5511999999999` | Places a call, if the rules allow it |
| `node call.mjs hangup` | Ends the call |
| `node agent.mjs check` / `create` / `update` | Publishes the script |
| `npm test` | Tests the rules |

Finished calls are saved in `calls/` with summary and transcript. They hold personal data: keep them on the user's machine and out of git.

Optional settings, added by hand to `.env` by the user: `ANSWER` (`allowed`, the default, answers only `ALLOWED_NUMBERS`; `all` answers everyone; `off`), `AUTO_CALL=1`, `MAX_CALLS_PER_DAY` (5), `BLOCKED_NUMBERS`, `GREETING` (accepts `{name}` and `{owner}`), `TIMEZONE`, `PORT`, `BROWSER`, `DEBUG=1`.

## Rules built into the code

It only calls a number that is in `ALLOWED_NUMBERS`, or a person who, in the last 24 hours, answered yes to a WhatsApp message offering a call. Even then: Monday to Saturday, 9h to 19h, 5 calls a day, one per person per day. This is there because WhatsApp blocks numbers that people report, and an unexpected AI call is an easy report. If the user asks to loosen these rules, explain that risk and suggest offering the call by message first. Do not turn this into a cold-calling tool. Do not put leads in `ALLOWED_NUMBERS`; it is for test phones.

The agent admits it is an AI when asked. Keep that, and only use a cloned voice with that person's permission. A user who wants to record or sell by phone at scale should check the rules that apply to them.

Before turning on `ANSWER=all` or `AUTO_CALL=1`, confirm with the user: from then on it talks to real customers unattended.

## Known limits

- **Placing calls may fail.** Incoming calls worked in real tests. In the same setup, outgoing calls to one number stayed on "connecting" after being answered, with `reason=enc` in the engine log, and the cause was not found. Test it early with the user's own phone, and do not promise it. Details in `references/troubleshooting.md`.
- One call at a time per number.
- Voice calls only. Video and group calls keep ringing on the phone.
- The computer must stay on and awake while the bridge runs. To move it to a server, read `references/server.md` after it works locally.

## When something goes wrong

Run `node doctor.mjs`, read the log, then `references/troubleshooting.md`. Orkesio docs: https://docs.orkesio.com/llms.txt. Cartesia docs: https://docs.cartesia.ai/llms.txt. Check them before changing an API call, since both products change often.
