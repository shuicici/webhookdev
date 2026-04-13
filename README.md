# WebhookDev

**Debug webhooks locally with a live dashboard.**

Stop switching between ngrok, terminal, and Postman. WebhookDev gives you a real-time dashboard to capture, inspect, and replay webhooks — all from one command.

## What It Does

```
$ webhookdev listen 3000
🪝 WebhookDev running!

  Dashboard:      http://localhost:3000/dashboard
  Webhook endpoint: http://localhost:3000/anything

  Point your webhooks to: http://localhost:3000/your-path
```

Point your Stripe/GitHub/Slack webhook at `http://localhost:3000/your-path`, then watch requests appear in the dashboard in real-time.

## Features

- **Live dashboard** — requests appear instantly as they arrive
- **Replay any request** — click Replay to forward to your local server
- **Retry Failed** — re-send failed requests with one click
- **Full inspection** — headers, body, query params, timestamp
- **No account required** — runs 100% locally

## Installation

```bash
npm install -g webhookdev
```

## Usage

```bash
# Start on default port 3000
webhookdev

# Start on custom port
webhookdev 8080

# Open dashboard
# (it's at http://localhost:PORT/dashboard automatically)
```

## How It Works

1. Run `webhookdev listen` — gets a local server running
2. Point your webhook provider (Stripe, GitHub, etc.) at `http://localhost:3000/your-path`
3. Watch requests appear in the dashboard at `http://localhost:3000/dashboard`
4. Click any request → **Replay** to forward it to your actual server (e.g., `http://localhost:4000/webhook`)

## Example: Stripe Webhook

```bash
# Terminal 1
webhookdev listen 3000

# Stripe Dashboard
# Set webhook URL to: http://localhost:3000/stripe-webhook

# Trigger a test event in Stripe
# Watch it appear in the dashboard

# Click Replay → set target URL to http://localhost:4242/webhook
# Stripe event is now forwarded to your server
```

## Requirements

- Node.js 18+

## License

MIT
