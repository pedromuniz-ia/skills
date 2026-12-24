# Accounts and access

## Orkesio (the WhatsApp side)

The bridge needs three values: Server URL (`https://<subdomain>.orkesio.dev`), inbox ID, and a token for that inbox.

**The user has their own Orkesio account:** they create an inbox in the panel and connect their WhatsApp by QR code.

**Someone lent them space in an account:** the owner should

1. Create a **new inbox** for this user, and **not add it to a group** with the owner's inboxes. Tokens in a group open every inbox of that group, so grouping would expose the owner's conversations.
2. Hand over only the Server URL, the new inbox's ID, and an access token of that inbox. The `send` level is a good fit: it reads messages and places calls, but cannot change the connection or delete the inbox. The Orkesio docs do not state the minimum level for calls; if `doctor.mjs` shows HTTP 403 on the calls permission, ask the owner to review the level.
3. **Never** hand over the Admin Token (it controls every inbox in the account) or a token of another inbox.
4. Send the token through a private channel, and revoke it if it leaks.

API routes, in case the owner prefers them to the panel: `POST /inbox/create` (header `admintoken`), `POST /inbox/connect` (headers `token`, `inboxid`; returns the QR), `POST /inbox/access` with `{"name": "...", "level": "send"}`. Pairing needs the inbox's main token or an `admin` access, so the owner starts it and the user scans the QR, or they do it together.

Both sides should know that whoever administers the account can technically reach that inbox's conversations.

Use a number that can be risked. This is not WhatsApp's official API, and WhatsApp may restrict numbers that misbehave. Prefer a number with normal use over a brand-new one.

## Cartesia (the voice side)

The user needs their own account at https://play.cartesia.ai and an API key. Calls consume their credits: look up the current price and check their plan with them before testing at length. Do not reuse another person's key, agent or cloned voice.

**Voice:** pick a Portuguese voice from the library, or clone the user's own in the Playground. Put its ID in `agent/config.json`. Clone someone else only with their permission.

**Model:** the template uses `claude-sonnet-5`, which read as the most natural in simulated Brazilian Portuguese conversations; Cartesia estimates about 0.7 s for its replies. The available list changes: check the Playground, or `list_agent_models` when the Cartesia connector (https://mcp.cartesia.ai/mcp) is connected. The connector is optional but handy for reading calls and versions.
