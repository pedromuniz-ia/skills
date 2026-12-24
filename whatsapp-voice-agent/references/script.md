# Writing the call script

`agent/instructions.md` is what the agent follows. Fill the `[[...]]` blanks and keep the `{{...}}` ones: the bridge fills those on every call. Plain spoken Portuguese, no jargon.

## Ask the user first

One question at a time, skipping what you already know:

1. What do you do, said the way you would to a neighbor?
2. Who will be on the other end, and why are you talking to them?
3. What should be settled when the call ends?
4. What is the offer, and what does it cost?
5. Which two questions would you really ask to understand that person?
6. What do people usually object to?

If the agent only answers calls (support, booking), drop the offer and the invitation and describe what it can solve and when it passes the matter to a person.

## What made calls sound human

These come from real test calls where the first versions sounded bad:

- **Open with one light exchange, then say why you are calling and ask permission.** Jumping from "tudo bem?" to a business question got "where are you going with this?" within seconds.
- **React before asking.** A question after a question feels like an interrogation.
- **Say why you ask.** "Te pergunto porque..." lowers the guard.
- **Keep turns under about 35 words.** Long turns sound read aloud, and people interrupt.
- **One icebreaker only.** Without that limit the agent chats forever.
- **Plan for confusion.** When the person asks what this is about, explain everything at once and wait. Do not ask or offer again.
- **Do not read the history aloud.** Quoting dates and old messages sounds like surveillance.
- **Ban invented facts.** Left free, the agent made up holiday plans, clients and results.
- **Be honest about prices, limits and being an AI.**

## Test before spending calls

Role-play in text: you follow the script, and a second person or a subagent plays a dry client, a suspicious one, a receptionist who does not decide, and one who says no. Fix what sounds pushy. Then use the browser link from `agent.mjs create`, then WhatsApp.

Change one thing at a time and publish with a note, so a worse version is easy to spot and undo.
