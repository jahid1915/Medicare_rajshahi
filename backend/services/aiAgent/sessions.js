const crypto = require('crypto');
const { fail } = require('./safety');
// Bounded, ephemeral metadata only. No chat transcripts, prices, stock or slots.
const sessions = new Map();
function session(id, user) {
  const now = Date.now();
  for (const [key, value] of sessions) if (value.expires < now) sessions.delete(key);
  const owner = String(user?._id || 'guest');
  let value = id && sessions.get(id);
  if (id && !value) throw fail('Conversation expired. Start a new conversation.', 410);
  if (value && value.owner !== owner) throw fail('Conversation belongs to a different session', 403);
  if (!value) {
    if (sessions.size >= 2000) throw fail('Conversation capacity reached. Try again shortly.', 503);
    value = { id: crypto.randomBytes(32).toString('hex'), owner, entities: {}, busy: false };
    sessions.set(value.id, value);
  }
  value.expires = now + 30 * 60000;
  return value;
}
module.exports = { session };
