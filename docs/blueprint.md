# AI Song Generator — Bot specification

**Archetype:** custom

**Voice:** playful and encouraging — write every user-facing message, button label, error, and empty state in this voice.

Telegram bot that converts any user text into a short AI-generated MP3 song (30-45s) using selected style/genre and language options. No storage, direct one-time generation and delivery.

> This is the complete contract for the bot. Implement EVERY entry point, flow, feature, integration, and edge case below. The completeness review checks the bot against this document after each build pass.

## Primary audience

- Telegram users
- Creative writers
- Social media content creators

## Success criteria

- User receives valid MP3 file within 10 seconds of generation request
- Error handling provides clear retry option for failed generations

## Entry points

Every feature must be reachable from the bot's command/button surface (button-first; only /start and /help are slash commands).

- **/start** (command, actor: user, command: /start) — Open main menu with generation options
- **/sing** (command, actor: user, command: /sing) — Directly submit text for song generation
  - inputs: text message
  - outputs: style selection menu, language selection menu
- **Generate Song** (button, actor: user, callback: generate:song) — Finalize options and start MP3 generation
  - inputs: selected style, selected language
  - outputs: status message, MP3 file

## Flows

### text_to_song
_Trigger:_ user message or /sing command

1. Display style/genre selection menu
2. Display language selection menu
3. Show generate button
4. Process generation request
5. Send MP3 file

_Data touched:_ user_message, generation_request

### error_handling
_Trigger:_ generation failure

1. Show error message
2. Display retry button

_Data touched:_ generation_request

## Data entities

Durable data (must survive a restart) uses the toolkit's persistent store, never in-memory maps.

- **user_message** _(retention: none)_ — Raw text input from user to be converted into song lyrics
  - fields: text_content, timestamp
- **generation_request** _(retention: session)_ — User text with selected style/genre and language options
  - fields: text, style, language, explicit_content
- **generated_mp3** _(retention: none)_ — AI-generated music file created from user input
  - fields: file_url, duration_seconds

## Integrations

- **Telegram** (required) — Bot API messaging and file delivery
- **AI Music Generation Service** (required) — Convert text to MP3 audio files
Call external APIs against their real contract (correct endpoints, ids, params); credentials from env. Do not fake responses.

## Owner controls

- Configure default style/genre options
- Set language presets
- Adjust max song duration
- Configure explicit content filter rules

## Permissions & privacy

- User input text is processed only for generation and not stored
- Explicit content filter blocks illegal/toxic text before processing
- No user data shared with third parties

## Edge cases

- Text contains blocked explicit content
- AI generation service returns invalid MP3
- User sends non-text messages (e.g. images, stickers)
- Concurrent generation requests from same user

## Required tests

- End-to-end text-to-MP3 generation flow with default options
- Error handling when AI service fails
- Explicit content filtering with various text inputs

## Assumptions

- Default style options include 7 genres (Pop, Rock, Hip-hop, Electronic, Jazz, Classical, Folk)
- Language presets include 6 languages (English, Russian, Spanish, French, German, Other) + auto-detect option
- Rate limiting is implemented server-side for abuse prevention
