// Archivo: api/leer-jugador.js (Vercel Serverless Function)
// Requisitos en Vercel -> Project Settings -> Environment Variables:
//   GEMINI_API_KEY = tu_clave_de_Google_AI_Studio

export default async function handler(req, res) {
  // Cabeceras CORS para que funcione desde el HTML local o cualquier dominio
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido. Usa POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Falta la variable de entorno GEMINI_API_KEY en Vercel.' });
  }

  try {
    const { imageBase64, mimeType = 'image/png', model = 'gemini-2.5-flash' } = req.body || {};
    if (!imageBase64) {
      return res.status(400).json({ error: 'Falta imageBase64 en la petición.' });
    }

    const systemPrompt = `Eres un extractor de datos experto en el juego online Hattrick (web oficial, Hattrick Portal, ScouTrik y portales de canteranos).
Analiza la captura de pantalla del jugador y devuelve ÚNICAMENTE un objeto JSON válido con estos campos exactos.
REGLAS ESTRICTAS:
1. NO inventes datos. Si un campo no se ve, está recortado o es ilegible, devuelve null y añade su nombre al array "missingFields".
2. Detecta la fuente en "sourceSite": "ht_official", "ht_portal", "youth_academy", "scoutrik" o "other".
3. Si el jugador es de cantera/academia (sin TSI/salario, edad < 17 o pone Academia/Juvenil/Youth), pon "isAcademy": true.
4. En habilidades, usa escala numérica de Hattrick (nulo=0, desastroso=1, horrible=2, pobre=3, débil=4, insuficiente=5, aceptable=6, bueno=7, excelente=8, formidable=9, destacado=10, brillante=11, magnífico=12, clase mundial=13, sobrenatural=14, titánico=15, extraterrestre=16, mítico=17, mágico=18, utópico=19, divino=20; si pone 20+X devuelve 20+X). Respeta decimales si aparecen (ej. 13.4 o 18.82).
5. En "spec", devuelve solo el código de 3 letras: IMP, CAB, RAP, POT, TEC, INF, EST o "" si no tiene especialidad.
6. Si en canteranos aparece un techo o máximo (por ejemplo "5 / 8"), guarda el nivel actual en el campo de habilidad y el techo en "caps".

Esquema JSON exacto:
{
  "sourceSite": "ht_official | ht_portal | youth_academy | scoutrik | other",
  "id": "string o null",
  "name": "string o null",
  "isAcademy": true | false,
  "ageYears": number | null,
  "ageDays": number | null,
  "country": "string o null",
  "team": "string o null",
  "spec": "IMP | CAB | RAP | POT | TEC | INF | EST | ''",
  "tsi": number | null,
  "sueldo": number | null,
  "forma": number | null,
  "resistencia": number | null,
  "caracterNum": number | null,
  "honestidadNum": number | null,
  "agresividadNum": number | null,
  "liderazgo": number | null,
  "experiencia": number | null,
  "porteria": number | null,
  "defensa": number | null,
  "jugadas": number | null,
  "lateral": number | null,
  "pases": number | null,
  "anotacion": number | null,
  "balonParado": number | null,
  "caps": {
    "porteria": number | null,
    "defensa": number | null,
    "jugadas": number | null,
    "lateral": number | null,
    "pases": number | null,
    "anotacion": number | null,
    "balonParado": number | null
  },
  "htmsActualExplicit": number | null,
  "htms28Explicit": number | null,
  "confidence": "high | medium | low",
  "missingFields": ["lista", "de", "campos", "faltantes"]
}`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const apiResp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              { text: systemPrompt },
              {
                inlineData: {
                  mimeType: mimeType,
                  data: imageBase64
                }
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json'
        }
      })
    });

    const data = await apiResp.json();
    if (!apiResp.ok) {
      return res.status(apiResp.status).json({ error: data?.error?.message || 'Error en Gemini API' });
    }

    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(match ? match[0] : cleaned);

    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error interno al procesar la imagen.' });
  }
}
