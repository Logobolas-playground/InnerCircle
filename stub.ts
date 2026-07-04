import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type TextChannel,
  type Message,
  AttachmentBuilder,
} from "discord.js";

/** Publisher (spec sec 10 - auto-post + delete button).
 *  Posts the finished meme with attribution and a delete / report button.
 *  Called once per enabled destination (dedicated wall and/or the source
 *  channel) so the same image can land in either or both. The autoPost flag
 *  reserves a future staging-approval path without changing callers. */

export const BTN_DELETE = "meme:delete";
export const BTN_REPORT = "meme:report";

export interface PublishInput {
  image: Buffer;
  caption: string;
  /** The original message we're celebrating, for attribution. */
  sourceAuthorId: string;
  sourceMessageUrl: string;
  /** If set, post as a reply to this message (used for in-channel/source posts). */
  replyToMessageId?: string;
}

export async function publish(
  channel: TextChannel,
  input: PublishInput,
): Promise<Message> {
  const file = new AttachmentBuilder(input.image, { name: "meme.png" });

  const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(BTN_DELETE).setEmoji("\u{1F5D1}\u{FE0F}").setLabel("Delete").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(BTN_REPORT).setEmoji("\u{1F6AB}").setLabel("Report").setStyle(ButtonStyle.Secondary),
  );

  return channel.send({
    content: `Meme of <@${input.sourceAuthorId}> - ${input.sourceMessageUrl}`,
    files: [file],
    components: [buttons],
    allowedMentions: { users: [], repliedUser: false },
    ...(input.replyToMessageId
      ? { reply: { messageReference: input.replyToMessageId, failIfNotExists: false } }
      : {}),
  });
}
