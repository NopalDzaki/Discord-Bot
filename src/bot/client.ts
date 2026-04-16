import {
  Client,
  GatewayIntentBits,
  TextChannel,
  AttachmentBuilder,
  Events,
  ChatInputCommandInteraction,
} from 'discord.js';
import { config } from '../config';
import { registerCommands, handleCommand } from './commands';

// ── Discord Client ─────────────────────────────────────────────────────

export const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

/**
 * Connect the Discord client and wait for ClientReady.
 */
export function connect(): Promise<void> {
  return new Promise((resolve, reject) => {
    client.once(Events.ClientReady, async (readyClient) => {
      console.log(`[Discord] Logged in as ${readyClient.user.tag}`);

      // Register slash commands
      try {
        await registerCommands(config.DISCORD_TOKEN, readyClient.user.id);
      } catch (err) {
        console.warn('[Discord] Failed to register slash commands:', err);
      }

      resolve();
    });

    // Handle slash command interactions
    client.on(Events.InteractionCreate, async (interaction) => {
      if (!interaction.isChatInputCommand()) return;
      try {
        await handleCommand(interaction as ChatInputCommandInteraction, client);
      } catch (err) {
        console.error('[Discord] Command error:', err);
        const reply = { content: '❌ Something went wrong.', ephemeral: true };
        if (interaction.deferred) {
          await interaction.editReply(reply).catch(() => {});
        } else {
          await interaction.reply(reply).catch(() => {});
        }
      }
    });

    client.once(Events.Error, reject);
    client.login(config.DISCORD_TOKEN).catch(reject);
  });
}

// ── Upload Result Type ─────────────────────────────────────────────────

export type DiscordUploadResult =
  | {
      success: true;
      url: string;
      messageId: string;
      channelId: string;
      attachmentId: string;
    }
  | {
      success: false;
      reason: 'rate_limit_exceeded' | 'discord_error';
    };

// ── Retry Config ───────────────────────────────────────────────────────

const RATE_LIMIT_MAX_RETRIES = 3;
const DISCORD_ERROR_MAX_RETRIES = 2;
const DISCORD_ERROR_RETRY_DELAY_MS = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ── Upload to Discord ──────────────────────────────────────────────────

/**
 * Uploads a file to a Discord text channel with retry logic.
 */
export async function uploadToDiscord(
  discordClient: Client,
  channelId: string,
  file: { buffer: Buffer; originalname: string; mimetype: string }
): Promise<DiscordUploadResult> {
  let rateLimitAttempts = 0;
  let discordErrorAttempts = 0;

  while (true) {
    try {
      const channel = await discordClient.channels.fetch(channelId);
      if (!channel || !(channel instanceof TextChannel)) {
        console.error(
          `[Discord] Channel fetch failed or wrong type. Got: ${channel?.constructor?.name ?? 'null'} for channelId=${channelId}`
        );
        return { success: false, reason: 'discord_error' };
      }

      const attachment = new AttachmentBuilder(file.buffer, {
        name: file.originalname,
      });

      const message = await channel.send({ files: [attachment] });
      const discordAttachment = message.attachments.first();

      if (!discordAttachment?.url) {
        return { success: false, reason: 'discord_error' };
      }

      return {
        success: true,
        url: discordAttachment.url,
        messageId: message.id,
        channelId: channel.id,
        attachmentId: discordAttachment.id,
      };
    } catch (err: any) {
      const isRateLimit =
        err?.status === 429 ||
        err?.httpStatus === 429 ||
        err?.code === 429;

      if (isRateLimit) {
        rateLimitAttempts++;
        if (rateLimitAttempts > RATE_LIMIT_MAX_RETRIES) {
          return { success: false, reason: 'rate_limit_exceeded' };
        }
        const retryAfterMs =
          (err?.retryAfter ?? err?.retry_after ?? 1) * 1000;
        console.warn(
          `[Discord] Rate limited. Waiting ${retryAfterMs}ms before retry ${rateLimitAttempts}/${RATE_LIMIT_MAX_RETRIES}`
        );
        await sleep(retryAfterMs);
      } else {
        discordErrorAttempts++;
        if (discordErrorAttempts > DISCORD_ERROR_MAX_RETRIES) {
          console.error(
            `[Discord] All retries exhausted. Last error:`,
            err
          );
          return { success: false, reason: 'discord_error' };
        }
        console.warn(
          `[Discord] Error uploading. Retry ${discordErrorAttempts}/${DISCORD_ERROR_MAX_RETRIES}: code=${err?.code} status=${err?.status} message=${err?.message ?? err}`
        );
        await sleep(DISCORD_ERROR_RETRY_DELAY_MS);
      }
    }
  }
}
