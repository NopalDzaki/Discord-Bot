import {
  ChatInputCommandInteraction,
  Client,
  PermissionFlagsBits,
  SlashCommandBuilder,
  TextChannel,
  ChannelType,
  EmbedBuilder,
  REST,
  Routes,
} from 'discord.js';
import fs from 'fs';
import path from 'path';
import { findAll, search as searchFiles, count } from '../database/fileRepository';

// ── Slash command definitions ──────────────────────────────────────────

export const commands = [
  new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Auto-create a #file-storage channel and configure the bot')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName('setchannel')
    .setDescription('Set an existing channel as the file storage destination')
    .addChannelOption((opt) =>
      opt
        .setName('channel')
        .setDescription('The channel to use for file storage')
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  new SlashCommandBuilder()
    .setName('status')
    .setDescription('Show current bot configuration and stats'),

  new SlashCommandBuilder()
    .setName('files')
    .setDescription('List the most recent uploaded files')
    .addIntegerOption((opt) =>
      opt
        .setName('limit')
        .setDescription('Number of files to show (default: 5)')
        .setRequired(false)
        .setMinValue(1)
        .setMaxValue(25)
    ),

  new SlashCommandBuilder()
    .setName('search')
    .setDescription('Search uploaded files by name')
    .addStringOption((opt) =>
      opt
        .setName('query')
        .setDescription('Search term to match against filenames')
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName('invite')
    .setDescription('Get the bot invite link with correct permissions'),
].map((cmd) => cmd.toJSON());

// ── Register commands with Discord API ────────────────────────────────

export async function registerCommands(token: string, clientId: string) {
  const rest = new REST().setToken(token);
  await rest.put(Routes.applicationCommands(clientId), { body: commands });
  console.log('[Discord] Slash commands registered globally');
}

// ── Write channel ID to .env ───────────────────────────────────────────

function updateEnvChannelId(channelId: string) {
  const envPath = path.resolve(process.cwd(), '.env');
  let content = fs.readFileSync(envPath, 'utf-8');

  if (/^DISCORD_CHANNEL_ID=.*/m.test(content)) {
    content = content.replace(
      /^DISCORD_CHANNEL_ID=.*/m,
      `DISCORD_CHANNEL_ID=${channelId}`
    );
  } else {
    content += `\nDISCORD_CHANNEL_ID=${channelId}`;
  }

  fs.writeFileSync(envPath, content, 'utf-8');
  process.env.DISCORD_CHANNEL_ID = channelId;
}

// ── Helpers ────────────────────────────────────────────────────────────

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// ── Command handlers ───────────────────────────────────────────────────

export async function handleCommand(
  interaction: ChatInputCommandInteraction,
  client: Client
) {
  switch (interaction.commandName) {
    // ── /setup ──────────────────────────────────────────────────────────
    case 'setup': {
      await interaction.deferReply({ ephemeral: true });

      const guild = interaction.guild;
      if (!guild) {
        await interaction.editReply('This command must be used in a server.');
        return;
      }

      // Check if #file-storage already exists
      let channel = guild.channels.cache.find(
        (c) => c.name === 'file-storage' && c.type === ChannelType.GuildText
      ) as TextChannel | undefined;

      if (!channel) {
        channel = await guild.channels.create({
          name: 'file-storage',
          type: ChannelType.GuildText,
          topic: 'File storage backend — managed by file-upload-bot',
          permissionOverwrites: [
            {
              id: guild.roles.everyone,
              deny: [PermissionFlagsBits.SendMessages],
            },
            {
              id: client.user!.id,
              allow: [
                PermissionFlagsBits.SendMessages,
                PermissionFlagsBits.AttachFiles,
              ],
            },
          ],
        });
      }

      updateEnvChannelId(channel.id);

      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle('✅ Setup Complete')
        .setDescription(`File storage channel set to <#${channel.id}>`)
        .addFields(
          { name: 'Channel ID', value: `\`${channel.id}\``, inline: true },
          {
            name: 'Upload endpoint',
            value: `\`POST http://localhost:${process.env.PORT ?? 3001}/upload\``,
            inline: false,
          }
        )
        .setFooter({
          text: 'Restart the server if it was already running to apply the new channel ID',
        });

      await interaction.editReply({ embeds: [embed] });
      break;
    }

    // ── /setchannel ─────────────────────────────────────────────────────
    case 'setchannel': {
      await interaction.deferReply({ ephemeral: true });

      const channel = interaction.options.getChannel('channel', true);

      if (channel.type !== ChannelType.GuildText) {
        await interaction.editReply('Please select a text channel.');
        return;
      }

      updateEnvChannelId(channel.id);

      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle('✅ Channel Updated')
        .setDescription(`File storage channel set to <#${channel.id}>`)
        .addFields({
          name: 'Channel ID',
          value: `\`${channel.id}\``,
          inline: true,
        })
        .setFooter({ text: 'Channel ID updated in .env and applied live' });

      await interaction.editReply({ embeds: [embed] });
      break;
    }

    // ── /status ─────────────────────────────────────────────────────────
    case 'status': {
      const channelId = process.env.DISCORD_CHANNEL_ID;
      const port = process.env.PORT ?? '3001';
      const registryEnabled = process.env.FILE_REGISTRY_ENABLED === 'true';
      const jwtEnabled = !!process.env.JWT_SECRET;
      const totalFiles = count();

      const channelMention = channelId ? `<#${channelId}>` : '❌ Not set';

      const embed = new EmbedBuilder()
        .setColor(0x57f287)
        .setTitle('📊 Bot Status')
        .addFields(
          { name: 'Storage Channel', value: channelMention, inline: true },
          { name: 'Port', value: `\`${port}\``, inline: true },
          { name: 'Total Files', value: `\`${totalFiles}\``, inline: true },
          {
            name: 'File Registry',
            value: registryEnabled ? '✅ Enabled' : '❌ Disabled',
            inline: true,
          },
          {
            name: 'JWT Auth',
            value: jwtEnabled ? '✅ Enabled' : '❌ Disabled',
            inline: true,
          },
          {
            name: 'Upload URL',
            value: `\`http://localhost:${port}/upload\``,
            inline: false,
          }
        );

      await interaction.reply({ embeds: [embed], ephemeral: true });
      break;
    }

    // ── /files ──────────────────────────────────────────────────────────
    case 'files': {
      await interaction.deferReply({ ephemeral: true });

      const limit = interaction.options.getInteger('limit') ?? 5;
      const allFiles = findAll();
      const files = allFiles.slice(0, limit);

      if (files.length === 0) {
        await interaction.editReply('📂 No files uploaded yet.');
        return;
      }

      const fileLines = files.map(
        (f, i) =>
          `**${i + 1}.** [\`${f.filename}\`](${f.discord_url}) — ${formatFileSize(f.size)}`
      );

      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle(`📁 Recent Files (${files.length}/${allFiles.length})`)
        .setDescription(fileLines.join('\n'))
        .setFooter({ text: `Showing ${files.length} of ${allFiles.length} total files` });

      await interaction.editReply({ embeds: [embed] });
      break;
    }

    // ── /search ─────────────────────────────────────────────────────────
    case 'search': {
      await interaction.deferReply({ ephemeral: true });

      const query = interaction.options.getString('query', true);
      const results = searchFiles(query);

      if (results.length === 0) {
        await interaction.editReply(`🔍 No files found matching "${query}".`);
        return;
      }

      const fileLines = results.slice(0, 10).map(
        (f, i) =>
          `**${i + 1}.** [\`${f.filename}\`](${f.discord_url}) — ${formatFileSize(f.size)}`
      );

      const embed = new EmbedBuilder()
        .setColor(0xfee75c)
        .setTitle(`🔍 Search Results for "${query}"`)
        .setDescription(fileLines.join('\n'))
        .setFooter({
          text: results.length > 10
            ? `Showing 10 of ${results.length} results`
            : `${results.length} result(s) found`,
        });

      await interaction.editReply({ embeds: [embed] });
      break;
    }

    // ── /invite ─────────────────────────────────────────────────────────
    case 'invite': {
      const clientId = process.env.DISCORD_CLIENT_ID ?? client.user?.id;
      const url = `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=51200&scope=bot+applications.commands`;

      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle('🔗 Invite Link')
        .setDescription(`[Click here to invite the bot](${url})`)
        .addFields({
          name: 'Permissions included',
          value: '`Send Messages`, `Attach Files`, `Manage Channels`',
        });

      await interaction.reply({ embeds: [embed], ephemeral: true });
      break;
    }
  }
}
