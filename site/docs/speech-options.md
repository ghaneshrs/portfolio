# Mixed-language speech for Saycost

Checked: 29 Oct 2026. Research only. No paid build.

The problem: you say "auto ku ezhunooru cash" or "chai pachaas rupees UPI". One sentence, two or three languages. Browser speech takes one language per session.

## Options

| | Browser speech (today) | Sarvam Speech to Text | Google Cloud Speech to Text |
|---|---|---|---|
| Mixed Tamil, Hindi, English | One language per session. en-IN catches romanized Tamil and Hindi number words well enough for the parser. | Built for Indian languages. Auto language detection. Saaras v4 lists a code-mix mode that keeps mixed speech as spoken. | One primary language plus alternative language codes. Picks a language, does not keep a code-mixed sentence as one. |
| Cost to you | Free | ₹29.40 per audio hour, pay as you go, plus GST. ₹100 free credit. | $0.016 per minute (V2 standard, first tier). V1 gives 60 free minutes a month. |
| Cost per entry (5 s clip) | ₹0 | About ₹0.04 | About $0.0013 |
| Cost per 1,000 entries | ₹0 | About ₹41 | About $1.33 |
| Privacy | Chrome sends the audio to Google for recognition. Saycost never sees the audio. | Audio goes to Sarvam through your server. Retention terms not stated on the pricing or API pages. | Audio goes to Google Cloud through your server. V1 is cheaper if you allow Google to log data. Do not opt in. |
| Build effort | Done | A Vercel serverless function holds the API key. Record audio with MediaRecorder, send, get text. | Same as Sarvam, plus a Google Cloud project and service account. |
| Works offline | No | No | No |

Per-entry math assumes per-second billing. Confirm in each dashboard before launch.

## Recommendation

1. Keep browser speech as the default. Free, no server, no key.
2. Keep growing the romanized word list in parse.js (normWords). Each failed phrase from testers becomes a test in t.js.
3. If testers still fail on mixed speech, pilot Sarvam behind an opt-in Menu switch: "Better mixed-language voice (sends audio to Sarvam)". Off by default.
4. Before the pilot, confirm in the Sarvam dashboard: current model name, code-mix mode, data retention, and that the key stays only in Vercel environment variables.
5. Skip Google Cloud. At about ₹88 to the dollar it costs nearly 3x Sarvam per minute, and it does not keep code-mixed sentences.

## Sources

- Sarvam pricing: https://docs.sarvam.ai/api-reference-docs/pricing
- Sarvam Speech to Text API: https://docs.sarvam.ai/api-reference-docs/speech-to-text
- Saaras v4 modes (third-party listing): https://www.callmissed.com/models/saaras-v4
- Google Cloud pricing: https://cloud.google.com/speech-to-text/pricing
- Google alternative languages: https://cloud.google.com/speech-to-text/docs/alternative-languages
