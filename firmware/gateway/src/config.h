#pragma once

// ─── WI-FI CREDENTIALS ──────────────────────────────────────
// The gateway connects to the school/classroom Wi-Fi to reach the backend
#define WIFI_SSID       "YOUR_WIFI_SSID"
#define WIFI_PASSWORD   "YOUR_WIFI_PASSWORD"

// ─── BACKEND SERVER ──────────────────────────────────────────
// IP address of machine running CubeQuest backend
#define SERVER_HOST     "192.168.1.100"
#define SERVER_PORT     3000

// ─── GATEWAY IDENTITY ────────────────────────────────────────
#define GATEWAY_ID      "GATEWAY_01"

// ─── ESP-NOW ─────────────────────────────────────────────────
#define ESPNOW_CHANNEL  1     // Must match student cubes

// ─── TIMING ──────────────────────────────────────────────────
#define WIFI_CONNECT_TIMEOUT_MS   15000
#define RECONNECT_INTERVAL_MS     5000
#define HEARTBEAT_INTERVAL_MS     10000

// ─── LED ─────────────────────────────────────────────────────
#define LED_PIN         2     // Built-in LED on most ESP32 dev boards
