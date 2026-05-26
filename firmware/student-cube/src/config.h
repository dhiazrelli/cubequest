#pragma once

// ─── CUBE IDENTITY ───────────────────────────────────────────
// Each cube should have a unique ID (flash before deployment)
#define CUBE_ID         "CUBE_01"
#define TEAM_NAME       "Team Alpha"

// ─── SESSION ─────────────────────────────────────────────────
// The session PIN — set before each quiz session
#define SESSION_PIN     "123456"

// ─── GATEWAY MAC ADDRESS ─────────────────────────────────────
// Replace with your Gateway ESP32's Wi-Fi MAC address
// Get it by running the gateway and reading Serial output
uint8_t GATEWAY_MAC[] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};

// ─── GPIO PIN MAPPING ────────────────────────────────────────
#define BTN_A_PIN       15    // Red button → Answer A
#define BTN_B_PIN       2     // Blue button → Answer B
#define BTN_C_PIN       4     // Yellow button → Answer C
#define BTN_D_PIN       5     // Green button → Answer D

// ─── LED PINS (Optional — NeoPixel or individual LEDs) ──────
#define LED_RED_PIN     18
#define LED_BLUE_PIN    19
#define LED_YELLOW_PIN  21
#define LED_GREEN_PIN   22
#define LED_STATUS_PIN  23    // Built-in or status LED

// ─── TIMING ──────────────────────────────────────────────────
#define HEARTBEAT_INTERVAL_MS  5000
#define DEBOUNCE_MS            200
#define SEND_RETRY_COUNT       3
#define SEND_RETRY_DELAY_MS    50

// ─── ESP-NOW ─────────────────────────────────────────────────
#define ESPNOW_CHANNEL  1     // Must match gateway channel
