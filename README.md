# RAAHI — Voice-First Delivery Incident Co-Pilot (Round 2 Prototype)

- **Live Prototype:** https://raahi-round2.vercel.app/
- **YouTube Demo:** https://youtu.be/Y3wB9vDLKK4
- **GitHub Repository:** https://github.com/Lokeshkuma31/raahi-round2

RAAHI lets a delivery rider who is safely stopped describe a delivery problem in natural speech (Hindi/Hinglish or English), then turns it into a reviewable **Delivery Exception Receipt** with a timestamp, optional location evidence, and a ready-to-share support message.

> **Prototype Boundary:** RAAHI saves local demo tickets (`RAAHI-0001`, etc.) only. It is **not** connected to Swiggy, Zomato, Blinkit, Zepto, Rapido, or any live delivery platform.

## Prerequisites
- Docker & Docker Compose (recommended for one-command start)
- Or Node.js 20+ and npm (for local development)
- Chrome or Edge browser for live Web Speech API (`SpeechRecognition`) testing (a clearly labelled sample/manual transcript fallback is built in for unsupported browsers)

## One-Command Start (Docker)
```bash
docker compose up --build
```
Open **http://localhost:3000** in your browser. No `.env` file or API keys are required.

Health check:
```bash
curl http://localhost:3000/api/health
```

## Local Development (without Docker)
```bash
npm install
npm run build
DATA_DIR=./data node server/index.js
```

## Running Tests
```bash
npx vitest run
```

## Manual Voice Test Steps
1. Open `http://localhost:3000` in Chrome or Edge.
2. Select **Hindi / Hinglish (demo)** or **English (India)**.
3. Tap **Start voice report** (or **Try sample incident** if no mic is available).
4. Speak: *"Prestige Gate B pe hoon. Guard gaadi andar nahi jaane de raha. Customer phone nahi utha raha. 10 minute se wait kar raha hoon."*
5. Review/edit the transcript and tap **Continue**.
6. Answer the single clarification question (e.g. **3 baar**).
7. Optionally tap **Capture my current location** (or choose **Manual location** / **Demo location**).
8. Review the Delivery Exception Receipt and tap **Save demo receipt**.
9. Refresh the page and verify the saved ticket (`RAAHI-0001`) persists in **Recent reports**.

## Known Limitations
- Browser `SpeechRecognition` availability varies by browser/OS and may use a server-based recognition service.
- No live aggregator API integration, automatic customer calling, SMS, or OS call-log reading.
- Detailed reporting is intended **only when safely stopped**.

## Reset Demo Data
To clear persisted Docker volume data:
```bash
docker compose down -v
```
