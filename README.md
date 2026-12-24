# Skills

Agent skills for Claude Code and other tools that read `SKILL.md`.

| Skill | What it does |
|---|---|
| [whatsapp-voice-agent](whatsapp-voice-agent/) | Sets up an AI voice agent for WhatsApp calls, bridging an [Orkesio](https://docs.orkesio.com) inbox to a [Cartesia](https://docs.cartesia.ai) agent. Includes the bridge code, a call-script template in Brazilian Portuguese, a guided setup and a diagnosis tool. |

## Install

```bash
npx skills add pedromuniz-ia/skills
```

Or copy the skill's folder to `~/.claude/skills/`. Then ask Claude Code, for example: "quero montar um agente de voz no WhatsApp".

## Before using whatsapp-voice-agent

- You need your own Orkesio inbox and Cartesia account. Calls consume Cartesia credits.
- It does not use WhatsApp's official API, so use a number you can afford to lose.
- By default it only calls your own test phones or people who accepted a call by message in the last 24 hours. Calling rules vary by country; check yours.
- Incoming calls worked in real tests of the project it came from. Outgoing calls may get stuck on "connecting"; see [troubleshooting](whatsapp-voice-agent/references/troubleshooting.md).
- This packaged version was tested against simulated services, not yet on a live WhatsApp call.

This project is independent and not affiliated with WhatsApp, Orkesio or Cartesia.

## License

[MIT](LICENSE)
