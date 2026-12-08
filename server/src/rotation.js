/**
 * Fair doubles rotation: YOUR PART TO WRITE.
 *
 * generateRound(players, courts, history) -> { courts: [{ team1: [a, b], team2: [c, d] }], sittingOut: [...] }
 *
 *   players : array of player ids who are present
 *   courts  : number of courts available (each court takes 4 players)
 *   history : what has happened in earlier rounds, for example
 *             { gamesPlayed: {id: n}, partnered: {"a-b": n}, opposed: {"a-b": n}, satOut: {id: n} }
 *
 * Aim, in order of priority:
 *   1. Players who have played the fewest games (or sat out the most) play first.
 *   2. Avoid repeating the same partner.
 *   3. Avoid repeating the same opponents.
 *
 * Idea: choose the 4 * courts players, then try the possible ways to split each
 * group of 4 into two pairs (there are only 3) and keep the one with the lowest
 * "repeat score" (partner repeats weigh more than opponent repeats).
 */
function generateRound() {
  throw new Error('Not implemented yet');
}

module.exports = { generateRound };
