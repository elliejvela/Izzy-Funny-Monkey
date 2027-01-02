import 'dotenv/config';
import {put, get} from '@vercel/blob'
import { InteractionResponseFlags, InteractionResponseType, MessageComponentTypes } from 'discord-interactions';
 
const myStorageFile = "myStupidStorage.json"

export function currentDateString() {
  return Date(Date.now()).toString()
}

export async function DiscordRequest(endpoint, options) {
  // append endpoint to root API URL
  let url;
  if(process.env.RECEIVE_DISCORD_REQ_FLAG === "true") {
    url = process.env.RECEIVE_DISCORD_REQ_URL + endpoint;
    console.log('sending request to test listener at: ' + url);
  } else {
    console.log('sending request to discord');
    url = "https://discord.com/api/v10/" + endpoint;
  }

  // Stringify payloads
  if (options.body) options.body = JSON.stringify(options.body);
  // Use fetch to make requests
  const res = await fetch(url, {
    headers: {
      Authorization: `Bot ${process.env.DISCORD_TOKEN}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'User-Agent': 'DiscordBot (https://github.com/discord/discord-example-app, 1.0.0)',
    },
    ...options
  });
  // throw API errors
  if (!res.ok) { 
    const data = await res.json();
    console.log(res.status);
    throw new Error(JSON.stringify(data));
  }
  // return original response
  console.log(res);
  return res;
}

export async function InstallGlobalCommands(appId, commands) {
  // API endpoint to overwrite global commands
  const endpoint = `applications/${appId}/commands`;

  try {
    // This is calling the bulk overwrite endpoint: https://discord.com/developers/docs/interactions/application-commands#bulk-overwrite-global-application-commands
    await DiscordRequest(endpoint, { method: 'PUT', body: commands });
  } catch (err) {
    console.error(err);
  }
}

// Simple method that returns a random emoji from list
export function getRandomEmoji() {
  const emojiList = ['😭','😄','😌','🤓','😎','😤','🤖','😶‍🌫️','🌏','📸','💿','👋','🌊','✨'];
  return emojiList[Math.floor(Math.random() * emojiList.length)];
}

export function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// return stored data as an object
export async function myStorageRead() {
  try {
    const raw_data = await get(myStorageFile, { access: 'private' });
    if (raw_data?.statusCode !== 200) {
      // if blob not found, create a new empty blob
      console.log("blob not found, returning empty data obj")
      return myStorageWrite({});
    }
    const chunks = [];
    for await (const chunk of raw_data.stream) {
        chunks.push(chunk);
    }
    const jsonString = Buffer.concat(chunks).toString('utf8');
    if (jsonString === '\0') return {};
    return JSON.parse(jsonString);

  } catch (err) {
    console.log(err)
    console.error("Error reading from storage");
    return undefined;
  }
};

// overwrite the entire contents of stored data
export async function myStorageWrite(data) {
  try {

    if (data) data = JSON.stringify(data)

    const blob = await put(myStorageFile, data, {
    access: 'private' /* or 'public' */,
    allowOverwrite: true
  });

  const res = Response.json(blob)
  return res;

  } catch (err) {
    console.log(err)
    console.error("Error writing to storage");
  }
}

export function sendBotErr(res, msg) {
  return res.send({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
      components: [
        {
          type: MessageComponentTypes.TEXT_DISPLAY,
          content: msg
        },
        {
          type: MessageComponentTypes.TEXT_DISPLAY,
          content: 'Please try again later. If this problem persists, contact Izzy.'
        }
      ]
    },
  });
}

export function sendBotMsg(res, msg) {
  return res.send({
    type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
    data: {
      flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
      components: [
        {
          type: MessageComponentTypes.TEXT_DISPLAY,
          content: msg
        },
      ]
    },
  });
}