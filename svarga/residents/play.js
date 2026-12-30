// The residents at the game tables. The moves are made by each game's own computer player, so they are always legal and
// the same rules hold for everyone. What is the resident's own: who comes to the table, how they like to play (from
// their trait), what they say, and what they remember of it. No language model. (play.js uses life.js; view.js draws it.)
const RESIDENT_PLAY = (L) => {
  "use strict";
  // Ludo: what a trait likes. hit: catching a token. hurry: the token in front. gather: the token furthest back. safe: a star or the home lane.
  const TASTE = {
    warm: { gather: 14 }, grumpy: { hit: 40 }, curious: { gather: 20, out: 10 }, shy: { safe: 34, hit: -30 }, proud: { hurry: 0.9 }, playful: { hit: 60, out: 12 }, calm: { safe: 26 }, stubborn: { hurry: 1.4 },
  };
  const WAY = { warm: "keeps all four tokens together", grumpy: "never lets a token go by", curious: "tries every token once", shy: "stays on the safe squares", proud: "runs for home", playful: "chases everyone", calm: "waits on the stars", stubborn: "moves one token and only that one" };
  // Carroms: 0 easy, 1 good, 2 a master. It belongs to the resident and does not change
  const hand = (id) => L.hash(id, 6, 44) % 3, HAND = ["is still learning", "plays well", "is one of the best in Svarga"];
  const SAID = {
    start: { warm: "So good to have company.", grumpy: "Fine. One game.", curious: "I want to see how you play.", shy: "Be gentle with me.", proud: "You may learn something.", playful: "I am going to chase you!", calm: "No hurry. Roll when you like.", stubborn: "I have a plan. I will not change it." },
    hit: { warm: "Sorry! That one had to go home.", grumpy: "You were in my way.", curious: "Oh! So that is what happens.", shy: "I did not mean to. Well, a little.", proud: "As I planned.", playful: "Got you!", calm: "Back to the start, my friend.", stubborn: "I said I was coming through." },
    hurt: { warm: "Well played!", grumpy: "I will remember that.", curious: "I did not see you there.", shy: "Oh no.", proud: "A lucky roll.", playful: "Hey! I will get you for that!", calm: "It is only a token.", stubborn: "I will come the same way again." },
    home: { warm: "One is home. How nice.", grumpy: "About time.", curious: "It fits!", shy: "Did you see that?", proud: "One more of mine is home.", playful: "Home! Home! Home!", calm: "One is resting now.", stubborn: "I told you it would get there." },
    won: { warm: "I won! Thank you for playing with me.", grumpy: "I won. Do not make a face.", curious: "I won? I won!", shy: "I think I won. Sorry.", proud: "Of course I won.", playful: "I win! Again, again!", calm: "That was a good game.", stubborn: "The plan worked." },
    lost: { warm: "You won, and I am happy for you.", grumpy: "Beginner's luck.", curious: "How did you do that?", shy: "You are very good.", proud: "I let you have this one.", playful: "One more! I was nearly there!", calm: "Well done. That was a fine game.", stubborn: "Next time I will do exactly the same, and win." },
  };
  const line = (s, what) => SAID[what][s.trait];
  // who would come to a table now: awake, and those who are not at work first. The same people for half an hour
  function free(t, first) {
    const turn = Math.floor(t / 1800);
    return L.crew.map((r) => L.state(r.id, t)).filter((s) => s.doing !== "asleep").sort((a, b) => (b.id === first) - (a.id === first) || (a.doing === "working") - (b.doing === "working") || L.hash(a.id, turn, 45) - L.hash(b.id, turn, 45));
  }
  const four = (t, first) => free(t, first).slice(0, 3);
  // one for each strength at Carroms, the easy one first
  const rivals = (t, first) => { const l = free(t, first), one = l.find((s) => s.id === first); return [0, 1, 2].map((h) => (one && hand(one.id) === h ? one : l.find((s) => hand(s.id) === h))).filter(Boolean); };
  /** Watches a game of Ludo and says who speaks next: { p, what } or nothing. seats: [{ pieces, captures }], me: the player's seat. */
  function watch(me) {
    let was = null, over = false;
    return (seats, winner) => {
      const now = seats.map((x) => ({ pieces: x.pieces.slice(), captures: x.captures || 0 })), old = was; was = now;
      if (!old || over) return null;
      if (winner !== null && winner >= 0) { over = true; return winner === me ? { p: now.map((x, p) => [x.pieces.filter((v) => v === 56).length, p]).filter((x) => x[1] !== me).sort((a, b) => b[0] - a[0])[0][1], what: "lost" } : { p: winner, what: "won" }; }
      const sent = (p) => now[p].pieces.some((v, i) => v < 0 && old[p].pieces[i] >= 0), took = (p) => now[p].captures > old[p].captures;
      for (let p = 0; p < 4; p++) if (p !== me && sent(p) && took(me)) return { p, what: "hurt" };
      for (let p = 0; p < 4; p++) if (p !== me && took(p) && sent(me)) return { p, what: "hit" };
      for (let p = 0; p < 4; p++) if (p !== me && now[p].pieces.some((v, i) => v === 56 && old[p].pieces[i] !== 56)) return { p, what: "home" };
      return null;
    };
  }
  /** What stays in the resident's memory of this player: games together, and how many the player won. */
  const after = (seen, game, won) => ({ ...seen, topic: game, games: { ...(seen && seen.games), [game]: { n: ((seen && seen.games && seen.games[game] && seen.games[game].n) || 0) + 1, you: ((seen && seen.games && seen.games[game] && seen.games[game].you) || 0) + (won ? 1 : 0), last: won ? 1 : 0 } } });
  return { free, four, rivals, line, watch, after, taste: (s) => TASTE[s.trait], way: (s) => WAY[s.trait], hand, skill: (s) => HAND[hand(s.id)] };
};
if (typeof module !== "undefined") module.exports = RESIDENT_PLAY;
