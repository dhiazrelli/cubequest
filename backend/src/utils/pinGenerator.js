/**
 * Generates a unique 6-digit session PIN.
 * Checks against existing sessions to avoid collisions.
 * @param {Set<string>} existingPins - Set of currently active PINs
 * @returns {string} A unique 6-digit PIN
 */
function generatePin(existingPins = new Set()) {
  let pin;
  let attempts = 0;
  const MAX_ATTEMPTS = 100;

  do {
    pin = Math.floor(100000 + Math.random() * 900000).toString();
    attempts++;
    if (attempts > MAX_ATTEMPTS) {
      throw new Error('Could not generate unique PIN after maximum attempts');
    }
  } while (existingPins.has(pin));

  return pin;
}

module.exports = { generatePin };
