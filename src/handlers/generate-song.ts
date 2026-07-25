import { Composer } from "grammy";
import type { Ctx } from "../bot.js";
import {
  inlineButton,
  inlineKeyboard,
  registerMainMenuItem,
} from "../toolkit/index.js";

type Style = "pop" | "rock" | "hip-hop" | "electronic" | "jazz" | "classical" | "folk";
type Language = "auto" | "english" | "russian" | "spanish" | "french" | "german" | "other";

interface SongRequest {
  text: string;
  style?: Style;
  language?: Language;
  explicitContent: boolean;
  generating?: boolean;
}

declare module "../bot.js" {
  interface Session {
    song?: SongRequest;
  }
}

const styles: ReadonlyArray<{ id: Style; label: string }> = [
  { id: "pop", label: "Pop" },
  { id: "rock", label: "Rock" },
  { id: "hip-hop", label: "Hip-hop" },
  { id: "electronic", label: "Electronic" },
  { id: "jazz", label: "Jazz" },
  { id: "classical", label: "Classical" },
  { id: "folk", label: "Folk" },
];

const languages: ReadonlyArray<{ id: Language; label: string }> = [
  { id: "auto", label: "Auto-detect" },
  { id: "english", label: "English" },
  { id: "russian", label: "Russian" },
  { id: "spanish", label: "Spanish" },
  { id: "french", label: "French" },
  { id: "german", label: "German" },
  { id: "other", label: "Other" },
];

const promptText = "Send me the words, idea, or tiny story you’d like turned into a song.";
const tooLongText = "That’s a lot of lyrics for a short song. Keep it under 1,500 characters and try again.";
const blockedText = "I can’t turn that into a song. Try a safer, kinder idea instead.";
const noActiveSongText = "Let’s start with your song idea. Send me the words you want to hear.";

// This is a deliberately conservative guard for explicit sexual content, threats,
// and instructions for serious wrongdoing. It runs before any third-party call.
const blockedContent = /\b(?:porn(?:ography)?|nudes?|explicit\s+sex|rape|kill\s+(?:yourself|them|someone)|suicide\s+(?:method|plan)|bomb\s+(?:recipe|instructions)|make\s+(?:a\s+)?(?:bomb|weapon)|racial\s+slur)\b/i;

registerMainMenuItem({ label: "🎵 Generate song", data: "generate:song", order: 10 });

const composer = new Composer<Ctx>();

function styleKeyboard() {
  return inlineKeyboard([
    [inlineButton("Pop", "song:style:pop"), inlineButton("Rock", "song:style:rock")],
    [inlineButton("Hip-hop", "song:style:hip-hop"), inlineButton("Electronic", "song:style:electronic")],
    [inlineButton("Jazz", "song:style:jazz"), inlineButton("Classical", "song:style:classical")],
    [inlineButton("Folk", "song:style:folk")],
    [inlineButton("Cancel", "song:cancel")],
  ]);
}

function languageKeyboard() {
  return inlineKeyboard([
    [inlineButton("Auto-detect", "song:language:auto"), inlineButton("English", "song:language:english")],
    [inlineButton("Russian", "song:language:russian"), inlineButton("Spanish", "song:language:spanish")],
    [inlineButton("French", "song:language:french"), inlineButton("German", "song:language:german")],
    [inlineButton("Other", "song:language:other")],
    [inlineButton("Back", "song:back:style"), inlineButton("Cancel", "song:cancel")],
  ]);
}

function confirmationKeyboard() {
  return inlineKeyboard([
    [inlineButton("🎵 Generate song", "generate:song")],
    [inlineButton("Back", "song:back:language"), inlineButton("Cancel", "song:cancel")],
  ]);
}

function labelFor<T extends string>(items: ReadonlyArray<{ id: T; label: string }>, id: T): string {
  return items.find((item) => item.id === id)?.label ?? id;
}

function requestIsReady(request: SongRequest | undefined): request is SongRequest & { style: Style; language: Language } {
  return Boolean(request?.text && request.style && request.language && !request.explicitContent);
}

function clearRequest(ctx: Ctx): void {
  ctx.session.song = undefined;
}

export async function acceptSongText(ctx: Ctx, rawText: string): Promise<void> {
  const text = rawText.trim();
  if (!text) {
    await ctx.reply("Give me a few words to sing, then I’ll shape them into a tune.");
    return;
  }
  if (text.length > 1500) {
    await ctx.reply(tooLongText);
    return;
  }
  if (blockedContent.test(text)) {
    ctx.session.song = { text: "", explicitContent: true };
    await ctx.reply(blockedText, {
      reply_markup: inlineKeyboard([[inlineButton("Try another idea", "generate:song")]]),
    });
    clearRequest(ctx);
    return;
  }

  ctx.session.song = { text, explicitContent: false };
  await ctx.reply("Nice spark. Pick the sound for your song.", { reply_markup: styleKeyboard() });
}

composer.callbackQuery("generate:song", async (ctx) => {
  await ctx.answerCallbackQuery();
  const request = ctx.session.song;
  if (!requestIsReady(request)) {
    ctx.session.song = { text: "", explicitContent: false };
    await ctx.editMessageText(promptText, {
      reply_markup: inlineKeyboard([[inlineButton("Back to menu", "menu:main")]]),
    });
    return;
  }
  if (request.generating) {
    await ctx.editMessageText("Your song is already cooking. Give it a moment.");
    return;
  }

  request.generating = true;
  await ctx.editMessageText("Your song is cooking now — this usually takes a few seconds.");

  // The blueprint does not name a music provider or provide credentials. Sending
  // an invented request would be misleading and could leak lyrics, so fail safely
  // until the owner supplies an actual service contract.
  request.generating = false;
  await ctx.editMessageText("Song making isn’t set up yet. Tap Retry after the music service is connected.", {
    reply_markup: inlineKeyboard([
      [inlineButton("Retry", "generate:song")],
      [inlineButton("Start over", "song:new")],
    ]),
  });
});

composer.callbackQuery(/^song:style:(pop|rock|hip-hop|electronic|jazz|classical|folk)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const request = ctx.session.song;
  if (!request || request.explicitContent) {
    await ctx.editMessageText(noActiveSongText);
    return;
  }
  request.style = ctx.match[1] as Style;
  await ctx.editMessageText("Great choice. Now pick the song language.", { reply_markup: languageKeyboard() });
});

composer.callbackQuery(/^song:language:(auto|english|russian|spanish|french|german|other)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  const request = ctx.session.song;
  if (!request?.style || request.explicitContent) {
    await ctx.editMessageText("Pick a sound first, then we’ll choose the language.", { reply_markup: styleKeyboard() });
    return;
  }
  request.language = ctx.match[1] as Language;
  await ctx.editMessageText(
    `Ready to make a ${labelFor(styles, request.style)} song in ${labelFor(languages, request.language)}.`,
    { reply_markup: confirmationKeyboard() },
  );
});

composer.callbackQuery("song:new", async (ctx) => {
  await ctx.answerCallbackQuery();
  clearRequest(ctx);
  await ctx.editMessageText(promptText, {
    reply_markup: inlineKeyboard([[inlineButton("Back to menu", "menu:main")]]),
  });
});

composer.callbackQuery("song:back:style", async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!ctx.session.song?.text) {
    await ctx.editMessageText(noActiveSongText);
    return;
  }
  await ctx.editMessageText("Pick the sound for your song.", { reply_markup: styleKeyboard() });
});

composer.callbackQuery("song:back:language", async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!ctx.session.song?.style) {
    await ctx.editMessageText("Pick a sound first, then we’ll choose the language.", { reply_markup: styleKeyboard() });
    return;
  }
  await ctx.editMessageText("Pick the song language.", { reply_markup: languageKeyboard() });
});

composer.callbackQuery("song:cancel", async (ctx) => {
  await ctx.answerCallbackQuery();
  clearRequest(ctx);
  await ctx.editMessageText("Your song idea is cleared. Tap Generate song when inspiration strikes.", {
    reply_markup: inlineKeyboard([[inlineButton("Back to menu", "menu:main")]]),
  });
});

composer.on("message:text", async (ctx, next) => {
  if (ctx.message.text.startsWith("/")) return next();
  if (blockedContent.test(ctx.message.text)) {
    await acceptSongText(ctx, ctx.message.text);
    return;
  }
  if (ctx.session.song?.generating) return next();
  await acceptSongText(ctx, ctx.message.text);
});

composer.on("message", async (ctx, next) => {
  if ("text" in ctx.message) return next();
  await ctx.reply("I need words to make music. Send a text idea and I’ll take it from there.");
});

export default composer;
