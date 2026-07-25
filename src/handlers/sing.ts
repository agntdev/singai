import { Composer } from "grammy";
import type { Ctx } from "../bot.js";
import { inlineButton, inlineKeyboard } from "../toolkit/index.js";
import { acceptSongText } from "./generate-song.js";

const composer = new Composer<Ctx>();

composer.command("sing", async (ctx) => {
  const text = ctx.match?.trim() ?? "";
  if (text) {
    await acceptSongText(ctx, text);
    return;
  }
  ctx.session.song = { text: "", explicitContent: false };
  await ctx.reply("Send the words or idea you want me to turn into a song.", {
    reply_markup: inlineKeyboard([[inlineButton("Back to menu", "menu:main")]]),
  });
});

export default composer;
