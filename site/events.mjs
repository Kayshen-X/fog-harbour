// No catch-all metadata bag. These are the only game fields that leave Pages.
export function eventData(name, round, flag) {
  if (name === 'game_start' || name === 'ai_guide_open' || name === 'page_view') return {}
  if (!Number.isInteger(round) || round < 1 || round > 12) return null
  if (name === 'peek_used') return { round_number: round }
  if (typeof flag !== 'boolean') return null
  if (name === 'challenge_made') return { round_number: round, success: Number(flag) }
  if (name === 'game_end') return { rounds_played: round, result: flag ? 'win' : 'loss' }
  return null
}
