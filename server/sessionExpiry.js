const hour = 3600000
const day = 24 * hour
const shortLifetime = 12 * hour

// 08:00 in China is midnight UTC. Add a day to the *local* calendar date.
function nextMorning(deadline) {
  return (Math.floor((deadline + 8 * hour) / day) + 1) * day
}

export function sessionExpiry(now, remember) {
  return remember ? nextMorning(now + 30 * day) : now + shortLifetime
}

export function migrateSession(session, now) {
  // Older records lack a remember flag. Never extend a possible short login.
  if (session.remember !== undefined || session.expiresAt <= now + shortLifetime) return false
  session.remember = true
  session.expiresAt = nextMorning(session.expiresAt)
  return true
}
