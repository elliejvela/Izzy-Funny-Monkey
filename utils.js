import 'dotenv/config';
import * as fs from 'node:fs/promises';

const myStorageFile = "myStupidStorage.json"

export async function DiscordRequest(endpoint, options) {
  // append endpoint to root API URL
  const url = 'https://discord.com/api/v10/' + endpoint;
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
    const raw_data = await fs.readFile(myStorageFile);
    const jsonString = Buffer.from(raw_data).toString('utf8')
    return JSON.parse(jsonString)
  } catch (err) {
    console.log(err)
    console.error("Error reading from storage");
    return myStorageWrite({})
  }
};

// overwrite the entire contents of stored data
export async function myStorageWrite(data) {
  try {
    if (data) data = JSON.stringify(data)
    return fs.writeFile(myStorageFile, data);
  } catch (err) {
    console.log(err)
    console.error("Error writing to storage");
  }
}