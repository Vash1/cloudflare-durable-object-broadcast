# Color Sync

A real-time color synchronization system built on Cloudflare Workers and Durable Objects. Designed for scenarios like stadium light shows where thousands of devices need to change color at the exact same moment.

When you hit the `/set?color=FF0000` endpoint, the server calculates an `effective_at` timestamp 2 seconds in the future and broadcasts it to all connected WebSocket clients. Each client tracks its latency and clock offset relative to the server, then schedules the color change to happen at the right local time. This compensates for network latency and clock drift.

## Getting started

```
pnpm install
npx wrangler deploy
```

Open the deployed URL in multiple browser tabs, then trigger a color change by visiting `/set?color=FF0000` (or any 3/6 character hex code). All tabs should change color at the same time.
