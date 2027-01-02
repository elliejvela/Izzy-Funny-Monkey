# Izzy's Funny Monkey

## Discord bot that gives you a terrible profile picture

Point this bot at a channel in your discord. As long as that channel has pictures, you can get assigned a random one that'll be your new profile picture! 

The bot also has permissioning features to prevent pesky users from messing with the configuration settings (i.e which channel is set as the pfp channel). The app maintains a list of 'mamas' whomst have permission to set the pfp channel. The user who installed the app to the discord server is designated as the initial mama. Mamas may add other mamas or remove other mamas from the mama list. 

### Slash Commands
```/pfp set-channel```
Select which channel to draw pfps from when rolling random pfps for users

```/pfp roll```
Selects a random image from the pfp channel and sends it in the channel where '/pfp roll' was sent.

```/pfp mama add```
Add a new mama to the mama list. May only be performed by existing mamas.

```/pfp mama remove```
Remove a mama from the mama list. May only be performed by existing mamas.

```/pfp mama list```
Display the list of current mamas. The list will post as an ephemeral message so only the user who invoked the command will be able to see the output. May only be performed by existing mamas.

### TODO aka Planned Features
* Implement OAuth2 flow so, with permission, the app can change users' profile pictures programatically
* This code is so loooong refactor to improve maintainability
* Rewrite the storage access interface to make basically any sense at all