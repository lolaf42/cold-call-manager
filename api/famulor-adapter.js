// Famulor.io adapter — stub, to be implemented once API docs are confirmed
// API docs: https://famulor.io/docs (check for REST endpoint details)

async function initiateCall(phone, script, apiKey) {
  throw new Error('Famulor.io adapter not yet configured. Bitte API Key in den Einstellungen hinterlegen und Adapter implementieren.')
}

async function getTranscript(callId, apiKey) {
  throw new Error('Famulor.io adapter not yet configured.')
}

module.exports = { initiateCall, getTranscript }
