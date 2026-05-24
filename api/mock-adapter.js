const TRANSCRIPTS = [
  `KI: Guten Tag! Ich rufe im Namen eines Personaldienstleisters an. Haben Sie aktuell Bedarf an qualifizierten Facharbeitern aus Osteuropa?\nKontakt: Ja, wir suchen tatsächlich gerade Produktionsmitarbeiter für unsere neue Linie.\nKI: Sehr gut! Wir vermitteln erfahrene Fachkräfte mit sofort verfügbar. Darf ich Ihnen weitere Informationen zusenden?\nKontakt: Ja, schicken Sie mir bitte Details per E-Mail. Meine Adresse ist info@firma.de.`,
  `KI: Guten Tag! Wir vermitteln qualifizierte Facharbeiter in Zeitarbeit. Haben Sie Interesse?\nKontakt: Nein danke, wir sind aktuell personell gut aufgestellt.\nKI: Verstehe. Darf ich mich in drei Monaten nochmals melden, falls sich Ihr Bedarf ändert?\nKontakt: Ja, das können Sie gerne tun.`,
  `KI: Guten Tag! Ich rufe bezüglich Personalvermittlung an. Haben Sie aktuell Bedarf?\nKontakt: Ich bin nicht der richtige Ansprechpartner dafür. Wenden Sie sich bitte an unsere Personalabteilung.\nKI: Wer ist dort zuständig und wie lautet die Durchwahl?\nKontakt: Frau Müller, Durchwahl 234. Am besten morgen vormittags anrufen.`,
  `KI: Guten Tag! Wir bieten Zeitarbeitskräfte aus Osteuropa an. Haben Sie Interesse?\nKontakt: Wir haben leider gerade keine freien Stellen.\nKI: Vielen Dank für die Auskunft. Wann wäre ein guter Zeitpunkt für einen erneuten Anruf?\nKontakt: Vielleicht in einem halben Jahr wieder.`,
]

const OUTCOMES = ['interested', 'not_interested', 'callback', 'not_interested']

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function initiateCall(phone, script) {
  await delay(400 + Math.random() * 400)
  return { callId: `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` }
}

async function getTranscript(callId) {
  await delay(200)
  const idx = Math.floor(Math.random() * TRANSCRIPTS.length)
  return { transcript: TRANSCRIPTS[idx], outcome: OUTCOMES[idx] }
}

module.exports = { initiateCall, getTranscript }
