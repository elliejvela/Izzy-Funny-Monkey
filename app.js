import 'dotenv/config';
import express from 'express';
import bodyParser from 'body-parser';
import proxy from 'express-http-proxy';
import {
  InteractionResponseFlags,
  InteractionResponseType,
  InteractionType,
  MessageComponentTypes,
  verifyKeyMiddleware,
  verifyWebhookEventMiddleware,
} from 'discord-interactions';
import {myStorageRead, myStorageWrite, DiscordRequest, currentDateString } from './utils.js';

// Create an express app
const app = express();

// Get port, or default to 3000
const PORT = process.env.PORT || 3000;

// to prevent spam, limit users to rolling a new pfp only once every 3 minutes 
// save this timeout length in ms
const TIMEOUT_LEN = 3 * 60 * 1000;

// attempt to load the pfp channel from storage
// if no pfp_channel has been stored then pfp_channel will be undefined.
let stored_data = await myStorageRead();

// Used to toggle local development mode i.e. forwarding requests to local dev environment
let devmodelocal = false;
app.use(proxy(process.env.LOCAL_DEV_URL, {
  filter: function(req, res) {
    if (devmodelocal) console.log(req);
    return devmodelocal && !req.headers['x-forwarded-for'];
  }
}))


// mount bodyParser middleware to the '/' route to parse html form inputs
app.use('/', bodyParser.urlencoded({extended : true}));
app.use('/', bodyParser.json());


// handler for rendering the site homepage
function homepage(req, res) {
  const res_body = `
    <h1>Welcome! To Izzy's Funny Monkey</h1>
    <h2>Developer Dashboard</h2>
    <h3>(If you're not Izzy you probably don't wanna touch these settings)</h3>
    <br/>
    <strong>Enable local development mode?</strong><br/>
    <p>(For testing purposes: this will reroute requests from the server to the local dev environment)</p><br/>
    <form name="config" id='config' action='/' method='POST'>
      <label name='devmode-label' for="devmode">Development Mode: </label>
      <select name="devmode" id="devmode" required>
        <option value="local" ${devmodelocal ? 'selected' : ''}>Local</option>
        <option value="deployed" ${!devmodelocal ? 'selected' : ''}>Deployed</option>
      </select>
      <input name="submit" type="submit" value="Submit"/>
    </form>
    ${req.method === 'POST' ? `<i>Form Submission Received at ${currentDateString()}</i>` : ''}
    ${devmodelocal ? '<p>devmode is now set to local. Refresh for this change to take effect</p>' : ''}
  `
  return res.send(res_body)
} 


// endpoints for web config dashboard
app.get('/', homepage);
app.post('/', 
  (req, res, next) => {
    if (!req.body) return res.sendStatus(400); 
    if (req.body.devmode === 'local') devmodelocal = true;
    else if (req.body.devmode === 'deployed') devmodelocal = false;
    else return res.sendStatus(400); 
    next()
  },
  homepage)

/**
 * Webhook events endpoint
 * Uses verifyWebhookEventMiddleware to handle verification requests
 */
app.post('/events',verifyWebhookEventMiddleware(process.env.PUBLIC_KEY), async function (req, res) {
  const {event} = req.body;
  const {data} = event;
  
  if (event.type === 'APPLICATION_AUTHORIZED' && data.integration_type == 0) {
    const user_id = data.user.id;
    const guild_id = data.guild.id;


    stored_data[guild_id] = {mamas:[user_id], timeout:{}};
    myStorageWrite(stored_data)
    return;
  } 

  console.error("Unhandled Event!")
  console.log(req.body);
	},
);

/**
 * Interactions endpoint URL where Discord will send HTTP requests
 * Parse request body and verifies incoming requests using discord-interactions package
 */
app.post('/interactions', verifyKeyMiddleware(process.env.PUBLIC_KEY), async function (req, res) {
  // Interaction id, type and data
  const {type, data, guild_id, member} = req.body;
  const usr_id = member.user.id
  let pfp_channel = stored_data[guild_id].pfp_channel;

  /**
   * Handle verification requests
   */
  if (type === InteractionType.PING) {
    return res.send({ type: InteractionResponseType.PONG });
  }

  /**
   * Handle slash command requests
   * See https://discord.com/developers/docs/interactions/application-commands#slash-commands
   */
  if (type === InteractionType.APPLICATION_COMMAND) {
    const { name } = data;

    // enter the pfp flow
    if (name === 'pfp') {
      const subcommand = data.options[0];

      if (subcommand.name === 'set-channel') {

        // check if user has set-channel priveleges
        if(stored_data[guild_id].mamas.indexOf(usr_id) >= 0){
          pfp_channel = subcommand.options[0].value
          stored_data[guild_id].pfp_channel = pfp_channel
          myStorageWrite(stored_data);
          console.log("pfp channel set to channel w id = " + pfp_channel)

          return res.send({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              flags: InteractionResponseFlags.IS_COMPONENTS_V2,
              components: [
                {
                  type: MessageComponentTypes.TEXT_DISPLAY,
                  content: `<@${usr_id}> set the pfp channel to <#${pfp_channel}>`
                }
              ]
            },
          });
        } else {
          return res.send({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
              components: [
                {
                  type: MessageComponentTypes.TEXT_DISPLAY,
                  content: `You do not have permission to set the pfp channel. Contact a mod if you believe this is a mistake.`
                }
              ]
            },
          });
        }
      }

      if (subcommand.name === 'mama'){
        // check if user has permission to edit mama list
        if(stored_data[guild_id].mamas.indexOf(usr_id) < 0){
          return res.send({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
              components: [
                {
                  type: MessageComponentTypes.TEXT_DISPLAY,
                  content: `You do not have permission to view or edit the mama list. Contact a mod if you believe this is a mistake.`
                }
              ]
            },
          });
        }

        const bottom_command = subcommand.options[0];
        if(bottom_command.name === 'list'){
          const stringified_mama_list = stored_data[guild_id].mamas.map((x) => {return `<@${x}>`}).toString()
          return res.send({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
                components: [
                  {
                    type: MessageComponentTypes.TEXT_DISPLAY,
                    content: `Current mamas are: ${stringified_mama_list}`
                  }
                ]
              },
            });
        }

        if (bottom_command.name === 'add') {
          const new_mama_id = bottom_command.options[0].value

          // check if user is already in the mama list
          if(stored_data[guild_id].mamas.indexOf(new_mama_id) >= 0){
            return res.send({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
                components: [
                  {
                    type: MessageComponentTypes.TEXT_DISPLAY,
                    content: `ERROR: <@${new_mama_id}> is already a mama.`
                  }
                ]
              },
            });
          }

          stored_data[guild_id].mamas.push(new_mama_id);
          myStorageWrite(stored_data)
          return res.send({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
              components: [
                {
                  type: MessageComponentTypes.TEXT_DISPLAY,
                  content: `Congratulations! <@${new_mama_id}> is now a mama.`
                }
              ]
            },
          });
        }

        if(bottom_command.name === 'remove') {
          const mama_to_remove = bottom_command.options[0].value;

          //check if a user is trying to un-mama themself
          if(mama_to_remove === usr_id){
            return res.send({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
                components: [
                  {
                    type: MessageComponentTypes.TEXT_DISPLAY,
                    content: `ERROR: You cannot un-mama yourself`
                  }
                ]
              },
            });
          }

          // check if mama_to_remove is a mama at all
          if(stored_data[guild_id].mamas.indexOf(mama_to_remove) < 0){
            return res.send({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
                components: [
                  {
                    type: MessageComponentTypes.TEXT_DISPLAY,
                    content: `ERROR: <@${mama_to_remove}> is not a mama.`
                  }
                ]
              },
            });
          }

          // check if removing a mama would render the mama list empty
          if(stored_data[guild_id].mamas.length <= 1){
            return res.send({
              type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
              data: {
                flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
                components: [
                  {
                    type: MessageComponentTypes.TEXT_DISPLAY,
                    content: `ERROR: Removing any more mamas would empty the mama list. You must have at least one designated mama to manage application permissions.`
                  }
                ]
              },
            });
          }

          // create a copy of the mama list, filtering out the requested mama_to_remove
          const new_mama_list = stored_data[guild_id].mamas.filter(function(el) { return el != mama_to_remove; }); 
          stored_data[guild_id].mamas = new_mama_list
          myStorageWrite(stored_data)
          return res.send({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
              components: [
                {
                  type: MessageComponentTypes.TEXT_DISPLAY,
                  content: `Congratulations! <@${mama_to_remove}> is no longer a mama.`
                }
              ]
            },
          }); 
        }

        console.log(bottom_command); 
      }

      if (subcommand.name === 'roll') {

        // if no pfp channel has been set, send an error message to the user)
        if(!pfp_channel) {
          return res.send({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
              components: [
                {
                  type: MessageComponentTypes.TEXT_DISPLAY,
                  content: `ERROR: No PFP channel has been set. Try setting one with /pfp set-channel.`
                }
              ]
            },
          });
        }
        
        // check if the timeout period has passed
        const timeout_end = stored_data[guild_id].timeout[usr_id]
        const timeout_remaining = timeout_end && (timeout_end - Date.now())
        if (timeout_remaining > 0){
          return res.send({
            type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
            data: {
              flags: InteractionResponseFlags.IS_COMPONENTS_V2 | InteractionResponseFlags.EPHEMERAL,
              components: [
                {
                  type: MessageComponentTypes.TEXT_DISPLAY,
                  content: `ERROR: You may only roll a pfp once every 3 minutes. Please try again in ${Math.floor(timeout_remaining / 60000)}m ${Math.floor(timeout_remaining / 1000) % 60}s`
                }
              ]
            },
          });
        }

        // send an initial ack before starting a lengthy operation
        let defer_message_response;
        try {
          defer_message_response = await (
            await res.send({
              type: InteractionResponseType.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE, 
            }).json()
          )
        } catch (err) {
          console.error('Error sending message:', err);
        }
        // get the token for our deferred message so we can follow-up later
        const interaction_token = defer_message_response.req.body.token  

        // Discord API limits max number of messages returned per query to 25.
        // Therefore, to get a random message sent the pfp channel, we should:
        //  (1) determine how many candidate messages exist in the pfp channel
        //  (2) pick a random number 1 - #candidate messages
        //  (3) query again with an offset = random number we chose

        // query #1: used to determine the number of candidate messages
        const query_string = `channel_id=${pfp_channel}&limit=1&has=image`; 
        const query_URI = `guilds/${guild_id}/messages/search?${query_string}`
        let query1;
        try {
          query1 = await (await DiscordRequest(query_URI, {method: "GET"})).json();
        } catch (err) {
          console.log(err)
          console.error('Error retrieving pfp channel data')
        }

        // pick a random message
        const rand_index = Math.floor(Math.random() * query1.total_results);
        let query2;
        try {
          query2 = await (await DiscordRequest(`${query_URI}&offset=${rand_index}`, {method: "GET"})).json()
        } catch (err) {
          console.error("Error requesting message from pfp channel")
        }
        // select a random image from those attached to the image
        const chosen_message = query2.messages[0][0];
        const chosen_attachment = chosen_message.attachments[Math.floor(Math.random() * chosen_message.attachments.length)]
        
        // Patch deferred message
        try {
          await DiscordRequest(`/webhooks/${process.env.APP_ID}/${interaction_token}/messages/@original`, {
            method: "PATCH",
            body: {
              content: `<@${usr_id}> your new pfp is:\n ${chosen_attachment.url.split('?')[0]}`,
            }
          });
          // save user timeout period
          stored_data[guild_id].timeout[usr_id] = Date.now() + TIMEOUT_LEN
          myStorageWrite(stored_data);
        } catch (err) {
          console.error("Error patching deferred message", err)
        }
        return;
      }
    }

    console.error(`unknown command: ${name}`);
    return res.status(400).json({ error: 'unknown command' });
  }

  console.error('unknown interaction type', type);
  return res.status(400).json({ error: 'unknown interaction type' });
});

app.listen(PORT, () => {
  console.log('Listening on port', PORT);
});
