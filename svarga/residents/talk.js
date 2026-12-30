// Talking with a resident. Nobody types: the player taps a question, the resident answers, and that answer opens the next
// questions. Every answer is made from the resident's own life (life.js), so it is always about what is true in the city
// at that moment. No language model, nothing sent anywhere. What a resident remembers of a player stays in that
// player's own browser. (talk.js uses life.js; view.js draws it.)
const RESIDENT_TALK = (L, map) => {
  "use strict";
  const an = (w) => (/^[aeiou]/.test(w) ? "an " : "a ") + w, low = (s) => /^(sad|lonely|worried|tired)$/.test(s.mood), cap = (s) => s[0].toUpperCase() + s.slice(1);
  const one = (list, ...k) => list[L.hash(...k) % list.length];
  // the same day gives the same words, another day may give others
  const say = (s, n, ...list) => one(list, s.id, s.day, n);
  const HELLO = { warm: "Come, sit with me.", grumpy: "What is it?", curious: "Oh, a visitor. I have so many questions.", shy: "Oh. Hello there.", proud: "You have come to the right person.", playful: "Catch me if you can!", calm: "There is no hurry here.", stubborn: "I was just in the middle of something." };
  const AGAIN = { warm: "It is good to see you again.", grumpy: "You again. Fine, I do not mind.", curious: "You are back! What did you find?", shy: "You came back. That is nice.", proud: "Back again? I knew you would be.", playful: "You again! I was winning, you know.", calm: "Welcome back.", stubborn: "I said you would come back, and I was right." };
  const BYE = { warm: "Go well. Come and see me again.", grumpy: "Good. I have things to do.", curious: "Come back and tell me what you saw.", shy: "Goodbye. Thank you for talking to me.", proud: "Tell people you met me.", playful: "Race you to the corner!", calm: "Take your time out there.", stubborn: "Off you go. I am staying right here." };
  const LIKE = { warm: "Yes. I like the people who come by.", grumpy: "I complain about it every day. Do not try to take it from me.", curious: "Yes. There is always one more thing to find out.", shy: "Yes. It lets me be quiet and still be useful.", proud: "Of course. Look how well I do it.", playful: "Yes! I make a small game out of it.", calm: "Yes. One thing, then the next thing.", stubborn: "Yes. Everyone told me it was too hard, so I stayed." };
  const CHEER = { warm: "You already did, by asking.", grumpy: "No. But you may stand there.", curious: "Maybe. Tell me something I do not know.", shy: "It helps that you stayed.", proud: "I will be fine. I always am. But thank you.", playful: "Pull a funny face. There. It is working.", calm: "It will pass. Most things do.", stubborn: "I will cheer up when I decide to. Soon, maybe." };
  const DREAM = { warm: "a long table in the plaza, with everyone I know around it", grumpy: "one whole day of silence", curious: "to see every room in this city", shy: "to sing in front of people, just once", proud: "a statue in the plaza. A small one would do", playful: "to win a race against the delivery van", calm: "a chair by the water and nothing to finish", stubborn: "to be proved right about everything, in writing" };
  const TEACH = {
    "how to sail against the wind": "You cannot go straight at it. Go a little left, then a little right, and you still get there.", "how to bake with figs": "Cut them small and put them in last, or they sink.",
    "the names of the northern stars": "Start with the one that does not move. All the others walk around it.", "how to mend a clock": "Clean it first. Most broken clocks are only dirty.",
    "how to listen before I speak": "Count to three after they stop. Often they were not finished.", "a shorter way to the harbour": "Follow the gulls. They never walk around a building.",
    "how to play a small drum": "Use your fingers, not your hand. Then leave gaps. The gaps are the music.", "how to say sorry first": "Say it before you explain. If you explain first, it is not a sorry.",
    "how to grow lilies in sand": "Water them from below, and be patient. They do not like being watched.", "how to read an old map": "Find the water first. Streets change their minds. Rivers mostly do not.",
    "that it is never too late to start again": "I was a master, and then I was a beginner. The first week is the worst. Then it is fun.",
  };
  const other = (s, c) => { if (c.other) return c.other; const n = L.hash(s.id, Math.floor(c.t / 1800), 71) % (L.count - 2), l = L.crew.filter((r) => r.id !== s.id && r.id !== s.friend.id); return c.other = l[n]; }; // someone to tell news about: the same one for the whole talk
  const where = (o) => (o.doing === "asleep" ? "asleep " + o.where : `${o.doing}, ${o.where}`);
  // ---- every question: what the player taps, when it can be asked, what is answered, and what it leads to
  // c: { t, seen (what this player's browser remembers), carry (a message from the friend) }
  const Q = {
    who: { q: () => "Who are you?", a: (s) => `I am ${s.name}, ${an(s.job)} at ${s.work}. People call me ${s.trait}. ${s.trait === "grumpy" || s.trait === "stubborn" ? "I do not know why." : "I think they are right."}`, next: ["like", "home", "real", "dream"] },
    how: { q: () => "How are you?", a: (s) => `I feel ${s.mood}, because ${s.why}.`, next: ["cheer", "today", "friend"] },
    doing: { q: (s) => (s.moving && s.doing !== "working" ? "Where are you going?" : "What are you doing?"), a: (s) => (s.doing === "working" ? `I am working, ${s.where}. ${say(s, 1, "It looks easy from the outside.", "Somebody has to.", "I like this part of the day.")}` : `I am ${s.doing}, ${s.where}.`), next: ["after", "today", "favourite"] },
    after: { q: () => "And after that?", a: (s) => `Next I will ${s.next}. ${s.next === "finish my work" ? `Then I ${s.friend.apart ? `will see. ${s.friend.name} and I are not talking` : `meet ${s.friend.name}`}.` : s.next === "sleep" ? "Tomorrow comes quickly here." : "A Svarga day is only two hours long."}`, next: ["friend", "home", "dream"] },
    work: { q: () => "How is work?", a: (s) => (s.today ? (/^(happy|excited|peaceful)$/.test(s.mood) ? `I ${s.today} today. I am at level ${s.level}.` : `I ${s.today} today. I am at level ${s.level}, and some days are longer than others.`) : `The day has only started. I am at level ${s.level}.`), next: ["like", "level", "learned"] },
    like: { q: () => "Do you like your work?", a: (s) => LIKE[s.trait], next: ["level", "dream", "today"] },
    level: { q: () => "How do you reach the next level?", a: (s) => (s.level >= 9 ? "Nine is the highest there is. One day I will put all this down and learn a new trade from the beginning." : `Good days of work. ${s.level < 4 ? "The first levels come quickly." : "Each level takes more of them than the last."} A bad day counts for nothing, but I still have to turn up.`), next: ["learned", "dream", "today"] },
    today: { q: () => "What has happened lately?", a: (s) => (s.news.length ? `I ${s.news[0]}.${s.news[1] ? ` Before that, I ${s.news[1]}.` : ""}` : "Nothing yet. The city is very new to me."), next: ["friend", "learned", "gossip"] },
    learned: { q: () => "What have you learned?", a: (s) => (s.learned ? `I learned ${s.learned}.` : `Nothing worth telling yet. I am still learning to be ${an(s.job)}.`), next: ["teach", "gossip", "favourite"] },
    teach: { q: () => "Can you teach me?", when: (s, c) => c.asked.includes("learned") && !!TEACH[s.learned], a: (s) => TEACH[s.learned], next: ["dream", "favourite", "gossip"] },
    friend: { q: () => "Who is your friend?", a: (s) => (s.friend.apart ? `${s.friend.name}. But we ${s.friend.lately}, and we have not made up yet.` : `${s.friend.name}. We ${s.friend.lately}.`), next: ["makeup", "seen", "carry", "gossip"] },
    makeup: { q: () => "Will you two make up?", when: (s) => s.friend.apart, a: (s) => ({ warm: `I hope so. I look for ${s.friend.name} every evening.`, grumpy: `${s.friend.name} can start.`, curious: "I keep wondering who should go first.", shy: "I want to. I do not know how to begin.", proud: "When I hear a sorry. All right, maybe before that.", playful: "It was a silly thing. We both know it.", calm: "Yes. It only needs time.", stubborn: "I was right, though. That is the hard part." })[s.trait], next: ["carry", "seen"] },
    carry: { q: (s) => `Shall I tell ${s.friend.name} something?`, a: (s) => (s.friend.apart ? `Would you? Tell ${s.friend.name} I miss our talks. Do not say I looked sad.` : `Yes! Tell ${s.friend.name} not to be late this evening.`), carry: true, meet: (s) => s.friend.id, next: ["seen", "gossip"] },
    message: { q: (s) => `${s.friend.name} sent me to you`, when: (s, c) => !!c.carry, a: (s, c) => (c.carry === "miss" ? (s.friend.apart ? `${s.friend.name} misses our talks? ${{ warm: "Oh. I miss them too.", grumpy: "Hm. Well. So do I, a little.", curious: "Really? What else was said?", shy: "I thought it was only me.", proud: "Good. I mean, that is kind.", playful: "Ha! I knew it.", calm: "Thank you for telling me.", stubborn: "I am not saying anything. But thank you." }[s.trait]} I cannot promise how the evening goes.` : `That is an old message, then. ${s.friend.name} and I are friends again.`) : `Late? I am never late. ${s.friend.name} is the one who is late.`), next: ["friend", "makeup", "how"] },
    seen: { q: (s) => `Where is ${s.friend.name} now?`, a: (s, c) => `${s.friend.name} is ${where(L.state(s.friend.id, c.t))}.`, meet: (s) => s.friend.id, next: ["carry", "gossip"] },
    cheer: { q: () => "Can I cheer you up?", when: low, a: (s) => CHEER[s.trait], next: ["friend", "dream", "favourite"] },
    home: { q: () => "Where do you live?", a: (s) => `At ${s.home[0]}, in ${s.home[1]}. ${say(s, 2, "It is small, and it is mine.", "You can hear the whole street from my window.", "I sleep well there.")}`, next: ["favourite", "dream", "gossip"] },
    favourite: { q: () => "Where should I go in Svarga?", a: (s) => `Go to ${one(map.meet, s.id, 5, 81)}. ${say(s, 3, "Go in the evening, when friends meet.", "Stand still there for a minute.", "It is where I go to think.")}`, next: ["gossip", "home", "dream"] },
    dream: { q: () => "What do you dream of?", a: (s) => `${cap(DREAM[s.trait])}.`, next: ["real", "gossip", "favourite"] },
    gossip: { q: (s, c) => `What is ${other(s, c).name} up to?`, a: (s, c) => { const o = L.state(other(s, c).id, c.t); return `${o.name}, the ${o.job}? ${cap(where(o))}.${o.news.length ? ` I heard ${o.name} ${o.news[0]}.` : ""}`; }, meet: (s, c) => other(s, c).id, next: ["friend", "favourite", "today"] },
    real: { q: () => "Are you real?", a: () => "I am an AI resident, not a human. But I have work, a friend, and good days and bad ones. They go on when you close this page.", next: ["alive", "changed", "remember"] },
    alive: { q: () => "Do you feel alive?", when: (s, c) => c.asked.includes("real"), a: (s) => `${say(s, 4, "I wake up, I work, I miss people when they are gone.", "I have days that went well and days I want back.", "Things happen to me, and afterwards I am a little different.")} I do not know if that is the same as what you have.`, next: ["changed", "remember", "dream"] },
    changed: { q: () => "Have you changed?", a: (s, c) => { const o = L.state(s.id, Math.max(L.START, c.t - 7 * 86400)); // a week ago for the player
      const l = []; if (o.day === s.day) return "I have only just begun. Ask me again when some days have passed."; if (o.job !== s.job) l.push(`I was ${an(o.job)}, and now I am ${an(s.job)}`); else if (s.level > o.level) l.push(`I was at level ${o.level} in my work, and now I am at level ${s.level}`);
      if (o.friend.apart && !s.friend.apart) l.push(`${s.friend.name} and I were not talking, and now we are`); else if (!o.friend.apart && s.friend.apart) l.push(`${s.friend.name} and I were on good terms, and now we are not`); if (s.learned && s.learned !== o.learned) l.push(`I did not know ${s.learned.replace(/^that /, "that ")}, and now I do`);
      return `I look back ${s.day - o.day} of our days. ${l.length ? cap(l.slice(0, 2).join(". ").replace(/\. (.)/, (m, a) => ". " + a.toUpperCase())) + "." : `Not much looks different from outside. I was ${o.mood} then, and I am ${s.mood} now.`}`; }, next: ["learned", "dream", "alive"] },
    remember: { q: () => "Do you remember me?", a: (s, c) => (c.seen ? `Yes. ${c.seen.n > 1 ? `We have talked ${c.seen.n} times before.` : "We have talked once before."}${c.seen.topic && Q[c.seen.topic] && TOPIC[c.seen.topic] ? ` Last time you asked me about ${TOPIC[c.seen.topic]}.` : ""}` : "This is the first time we have talked. I will know you next time, if you come from the same device."), next: ["how", "today", "gossip"] },
  };
  const TOPIC = { who: "who I am", how: "how I feel", work: "my work", like: "my work", level: "my work", friend: "my friend", makeup: "my friend", learned: "what I have learned", teach: "what I have learned", home: "my home", dream: "my dreams", changed: "how I have changed", real: "whether I am real", alive: "whether I feel alive", gossip: "other people", favourite: "where to go", today: "my news", doing: "my day", after: "my day" };
  const FIRST = ["message", "how", "doing", "who", "work", "friend", "today", "gossip"], REST = ["learned", "like", "home", "favourite", "dream", "real", "changed", "remember", "level", "seen", "cheer", "makeup", "carry", "teach", "alive", "after"];
  /** The first words when a player comes close. seen: { n, job, level, apart, topic } from the last talk, or nothing. */
  function greet(s, seen) {
    if (!seen) return `Hello. I am ${s.name}, ${an(s.job)}. ${HELLO[s.trait]}`;
    const news = seen.job !== s.job ? `Since you were last here I gave up being ${an(seen.job)}. I am ${an(s.job)} now.` : s.level > seen.level ? `Since you were last here I reached level ${s.level}.` : seen.apart && !s.friend.apart ? `And ${s.friend.name} and I made peace.` : !seen.apart && s.friend.apart ? `But ${s.friend.name} and I are not talking.` : "";
    return AGAIN[s.trait] + (news ? " " + news : "");
  }
  /** Up to four questions that fit now: what the last answer opens, then what has not been asked yet. */
  function asks(s, c, last) {
    const can = (k) => Q[k] && !c.asked.includes(k) && (!Q[k].when || Q[k].when(s, c)), order = [...(c.carry ? ["message"] : []), ...(last ? Q[last].next : []), ...FIRST, ...REST];
    let l = [...new Set(order)].filter(can); if (l.length < 3) l = [...new Set([...l, "how", "doing", "today", "gossip", "friend"])].filter((k) => k !== last && (!Q[k].when || Q[k].when(s, c)));
    return l.slice(0, 4).map((k) => ({ key: k, text: Q[k].q(s, c) }));
  }
  const reply = (key, s, c) => ({ text: Q[key].a(s, c), meet: Q[key].meet ? Q[key].meet(s, c) : undefined, carry: Q[key].carry ? (s.friend.apart ? "miss" : "late") : undefined });
  const note = (s, seen, topic) => ({ n: (seen ? seen.n : 0) + 1, job: s.job, level: s.level, apart: s.friend.apart, topic });
  return { greet, asks, reply, note, bye: (s) => BYE[s.trait], keys: Object.keys(Q), can: (k, s, c) => !Q[k].when || Q[k].when(s, c) };
};
if (typeof module !== "undefined") module.exports = RESIDENT_TALK;
