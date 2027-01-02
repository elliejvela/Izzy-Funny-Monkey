import 'dotenv/config';
import { getRPSChoices } from './game.js';
import { capitalize, InstallGlobalCommands } from './utils.js';

// Get the game choices from game.js
function createCommandChoices() {
  const choices = getRPSChoices();
  const commandChoices = [];

  for (let choice of choices) {
    commandChoices.push({
      name: capitalize(choice),
      value: choice.toLowerCase(),
    });
  }

  return commandChoices;
}

const PFP_COMMAND = {
  name: "pfp",
  description: "Assigns you a random profile picture",
  options: [
    {
      type: 1,
      name: "set-channel",
      description: "Set the pfp channel. Only mamas can do this",
      options: [
        {
          type: 7,
          name: "channel",
          description: "Choose which channel to search for potential pfps",
          required: true
        }
      ]

    },
    {
      type: 2,
      name: "mama",
      description: "Edit users with elevated permissions. Only mamas can do this",
      options: [
        {
          type: 1,
          name: "list",
          description: "View the list of mamas"
        },
        {
          type: 1,
          name: "add",
          description: "Grant user permission to set-channel",
          options:[
            {
              type: 6,
              name: "user",
              description: "Pick a user",
              required: true
            }
          ]
        },
        {
          type: 1,
          name: "remove",
          description: "Revoke user permission to set-channel",
          options:[
            {
              type: 6,
              name: "user",
              description: "Pick a user",
              required: true
            }
          ]
        }
      ]
    },
    {
      type: 1,
      name: "roll",
      description: "Roll a random profile picture",
    }
  ],
  type: 1,
  integration_types: [0],
  contexts: [0]
}

const TEST_COMMAND = {
  name: "test",
  description: "tests that the bot is properly communicating with discord",
  type: 1,
   integration_types: [0],
  contexts: [0]
}

const ALL_COMMANDS = [PFP_COMMAND, TEST_COMMAND];

InstallGlobalCommands(process.env.APP_ID, ALL_COMMANDS);
