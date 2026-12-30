// The apps of the Smaran family: all that a resident knows of the world outside Svarga. Facts from each app's own README.
export const APPS=[
["smaran",/\bsmaran(?! ?(?:world|streaks|city))\b/i,"Smaran is one username and password for every app here. No wallet, and nothing to buy.","Pick a username and a password, and sign in. The same two work in every Smaran app. Keep the password safe, because nobody can reset it."],
["arcade",/\bforever ?arcade\b/i,"Forever Arcade is the home of all these games, and of Svarga.","Open Forever Arcade and pick a game. One username and password works in all of them."],
["ludo",/\bludo(?: free ?flow)?\b/i,"Ludo here has four colours and no turns: everyone rolls whenever they like. The table is in Solstice Plaza.","Sit at the Ludo table in Solstice Plaza and tap to roll. Nobody waits for a turn. Bring all four tokens home to win."],
["carroms",/\bcarr?oms?\b/i,"Carroms has nine coins each and one queen. The table is in Solstice Plaza, beside the Ludo table.","Flick the striker from your line and pocket your nine coins. The queen has to be covered. You can play the computer or another person."],
["yugam",/\byug[ao]m\b/i,"Yugam is a medieval strategy game. You build a realm through four eras, raise armies and take the land.","Gather, build and trade first, then raise land and sea armies. You can play alone, or with two to six people online."],
["magicover",/\bmagic ?over\b/i,"Magic Over is a cricket duel in 3D, against the computer or a friend.","Time your shot when the ball comes. The bowler's trick stays hidden until the ball is played. One four or six while signed in can bring you a relic."],
["yantram",/\byantram\b/i,"Yantram is a battle of machines. Your mech walks, or turns into a hovercraft.","Capture the outposts and turrets, send your squads down the lanes, and break the enemy core."],
["eternalbliss",/\beternal ?bliss\b/i,"EternalBliss is an adventure with quests, battles, shared worlds and duels.","Start alone in the Farlands and take a quest, or sign in and join a shared world."],
["smaranworld",/\bsmaran ?world\b/i,"SmaranWorld is an open country of 144 villages where people walk and talk.","Sign in and walk. A player's first relic also brings one of the villages, to keep for good."],
["streaks",/\bstreaks\b/i,"Smaran Streaks is a daily check-in for up to three habits.","Choose up to three habits and check in once a day."],
["chess",/\bchess\b/i,"There is no chess table in Svarga. We have Ludo and Carroms in Solstice Plaza.","There is no chess table in Svarga. We have Ludo and Carroms in Solstice Plaza."]];
export const appOf=t=>APPS.find(a=>a[1].test(t));
