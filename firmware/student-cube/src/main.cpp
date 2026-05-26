/**
 * CubeQuest — Student Cube Firmware
 * 
 * ESP32-based quiz answer cube using ESP-NOW protocol.
 * Communicates with a Gateway ESP32 that bridges to the backend server.
 * 
 * Hardware:
 *   - 4 colored buttons (A/B/C/D)
 *   - 4 LEDs for feedback (optional)
 *   - Status LED
 * 
 * Flow:
 *   1. Boot → Initialize ESP-NOW
 *   2. Register with gateway (send join message)
 *   3. Wait for question:start from gateway
 *   4. Student presses button → send answer via ESP-NOW
 *   5. Receive ack from gateway
 *   6. Wait for next question
 */

#include <Arduino.h>
#include <esp_now.h>
#include <WiFi.h>
#include <ArduinoJson.h>
#include "config.h"

// ─── CUBE STATE MACHINE ─────────────────────────────────────

enum CubeState {
  STATE_INIT,
  STATE_JOINING,
  STATE_WAITING,      // In lobby or between questions
  STATE_ANSWERING,    // Question active — buttons enabled
  STATE_ANSWERED,     // Answer sent — waiting for next question
  STATE_DONE          // Session ended
};

CubeState cubeState = STATE_INIT;

// ─── ESP-NOW MESSAGE TYPES ──────────────────────────────────

// Message structure for ESP-NOW communication
// Max ESP-NOW payload is 250 bytes
typedef struct {
  char type[16];       // "join", "answer", "heartbeat"
  char cubeId[16];
  char sessionId[8];
  char data[32];       // Answer letter or other data
  char teamName[32];
} CubeMessage;

typedef struct {
  char type[16];       // "joined", "question_start", "question_end", "ack", "session_end"
  char data[64];       // JSON or simple data
  uint8_t questionIdx;
  uint8_t timeLimit;
} GatewayMessage;

// ─── STATE VARIABLES ────────────────────────────────────────

volatile bool sendSuccess = false;
unsigned long lastHeartbeat = 0;
unsigned long lastButtonPress = 0;
uint8_t currentQuestionIndex = 0;
bool answerAcked = false;

// ─── BUTTON HANDLING ────────────────────────────────────────

struct Button {
  uint8_t pin;
  char answer;
  uint8_t ledPin;
  bool lastState;
};

Button buttons[] = {
  { BTN_A_PIN, 'A', LED_RED_PIN,    HIGH },
  { BTN_B_PIN, 'B', LED_BLUE_PIN,   HIGH },
  { BTN_C_PIN, 'C', LED_YELLOW_PIN, HIGH },
  { BTN_D_PIN, 'D', LED_GREEN_PIN,  HIGH },
};

const int NUM_BUTTONS = sizeof(buttons) / sizeof(buttons[0]);

// ─── LED FEEDBACK ───────────────────────────────────────────

void setStatusLED(bool on) {
  digitalWrite(LED_STATUS_PIN, on ? HIGH : LOW);
}

void flashLED(uint8_t pin, int times, int delayMs) {
  for (int i = 0; i < times; i++) {
    digitalWrite(pin, HIGH);
    delay(delayMs);
    digitalWrite(pin, LOW);
    if (i < times - 1) delay(delayMs);
  }
}

void flashAllLEDs(int times, int delayMs) {
  for (int i = 0; i < times; i++) {
    for (int j = 0; j < NUM_BUTTONS; j++) {
      digitalWrite(buttons[j].ledPin, HIGH);
    }
    delay(delayMs);
    for (int j = 0; j < NUM_BUTTONS; j++) {
      digitalWrite(buttons[j].ledPin, LOW);
    }
    if (i < times - 1) delay(delayMs);
  }
}

void setAnsweringLEDs() {
  // All LEDs glow dimly to show "ready to answer"
  for (int j = 0; j < NUM_BUTTONS; j++) {
    analogWrite(buttons[j].ledPin, 50);
  }
}

void clearLEDs() {
  for (int j = 0; j < NUM_BUTTONS; j++) {
    digitalWrite(buttons[j].ledPin, LOW);
  }
}

// ─── ESP-NOW CALLBACKS ──────────────────────────────────────

void onDataSent(const uint8_t *mac_addr, esp_now_send_status_t status) {
  sendSuccess = (status == ESP_NOW_SEND_STATUS_SUCCESS);
  if (sendSuccess) {
    Serial.println("✅ ESP-NOW: Message delivered");
  } else {
    Serial.println("❌ ESP-NOW: Delivery failed");
  }
}

void onDataReceived(const esp_now_recv_info_t *info, const uint8_t *incomingData, int len) {
  GatewayMessage msg;
  memcpy(&msg, incomingData, sizeof(msg));

  Serial.printf("📨 Received: type=%s, questionIdx=%d\n", msg.type, msg.questionIdx);

  if (strcmp(msg.type, "joined") == 0) {
    cubeState = STATE_WAITING;
    flashAllLEDs(3, 150);
    Serial.println("🟦 Successfully joined session!");
  }
  else if (strcmp(msg.type, "q_start") == 0) {
    cubeState = STATE_ANSWERING;
    currentQuestionIndex = msg.questionIdx;
    setAnsweringLEDs();
    Serial.printf("❓ Question %d started! (Time: %ds)\n", msg.questionIdx + 1, msg.timeLimit);
  }
  else if (strcmp(msg.type, "q_end") == 0) {
    cubeState = STATE_WAITING;
    clearLEDs();
    // Flash correct answer LED
    char correctAnswer = msg.data[0]; // 'A', 'B', 'C', or 'D'
    for (int j = 0; j < NUM_BUTTONS; j++) {
      if (buttons[j].answer == correctAnswer) {
        flashLED(buttons[j].ledPin, 5, 200);
        break;
      }
    }
    Serial.printf("📊 Question ended. Correct: %c\n", correctAnswer);
  }
  else if (strcmp(msg.type, "ack") == 0) {
    answerAcked = true;
    Serial.println("✅ Answer acknowledged by server");
  }
  else if (strcmp(msg.type, "session_end") == 0) {
    cubeState = STATE_DONE;
    flashAllLEDs(5, 100); // Celebration pattern
    Serial.println("🏁 Session ended!");
  }
}

// ─── SEND MESSAGE ───────────────────────────────────────────

bool sendMessage(CubeMessage &msg) {
  for (int attempt = 0; attempt < SEND_RETRY_COUNT; attempt++) {
    sendSuccess = false;
    esp_err_t result = esp_now_send(GATEWAY_MAC, (uint8_t *)&msg, sizeof(msg));

    if (result == ESP_OK) {
      delay(SEND_RETRY_DELAY_MS);
      if (sendSuccess) return true;
    }

    Serial.printf("⚠️ Send attempt %d failed, retrying...\n", attempt + 1);
    delay(SEND_RETRY_DELAY_MS);
  }
  return false;
}

// ─── JOIN SESSION ───────────────────────────────────────────

void joinSession() {
  CubeMessage msg;
  strcpy(msg.type, "join");
  strcpy(msg.cubeId, CUBE_ID);
  strcpy(msg.sessionId, SESSION_PIN);
  strcpy(msg.teamName, TEAM_NAME);
  strcpy(msg.data, "");

  Serial.printf("🔗 Joining session %s as %s...\n", SESSION_PIN, TEAM_NAME);

  if (sendMessage(msg)) {
    cubeState = STATE_JOINING;
    setStatusLED(true);
  } else {
    Serial.println("❌ Failed to send join message");
    // Will retry in loop
  }
}

// ─── SEND ANSWER ────────────────────────────────────────────

void sendAnswer(char answer) {
  if (cubeState != STATE_ANSWERING) return;

  CubeMessage msg;
  strcpy(msg.type, "answer");
  strcpy(msg.cubeId, CUBE_ID);
  strcpy(msg.sessionId, SESSION_PIN);
  msg.data[0] = answer;
  msg.data[1] = '\0';
  strcpy(msg.teamName, TEAM_NAME);

  // Visual feedback — light up the pressed button
  for (int j = 0; j < NUM_BUTTONS; j++) {
    if (buttons[j].answer == answer) {
      clearLEDs();
      digitalWrite(buttons[j].ledPin, HIGH);
      break;
    }
  }

  Serial.printf("📤 Sending answer: %c\n", answer);

  if (sendMessage(msg)) {
    cubeState = STATE_ANSWERED;
    Serial.println("📤 Answer sent!");
  } else {
    Serial.println("❌ Failed to send answer!");
    // Re-enable answering
    setAnsweringLEDs();
  }
}

// ─── SEND HEARTBEAT ─────────────────────────────────────────

void sendHeartbeat() {
  CubeMessage msg;
  strcpy(msg.type, "heartbeat");
  strcpy(msg.cubeId, CUBE_ID);
  strcpy(msg.sessionId, SESSION_PIN);
  strcpy(msg.data, "");
  strcpy(msg.teamName, "");

  esp_now_send(GATEWAY_MAC, (uint8_t *)&msg, sizeof(msg));
}

// ─── SETUP ──────────────────────────────────────────────────

void setup() {
  Serial.begin(115200);
  Serial.println("\n╔══════════════════════════════╗");
  Serial.println("║    🟦 CubeQuest Student Cube  ║");
  Serial.printf("║    ID: %-22s║\n", CUBE_ID);
  Serial.printf("║    Team: %-20s║\n", TEAM_NAME);
  Serial.printf("║    Session: %-17s║\n", SESSION_PIN);
  Serial.println("╚══════════════════════════════╝\n");

  // Initialize buttons (INPUT_PULLUP — pressed = LOW)
  for (int i = 0; i < NUM_BUTTONS; i++) {
    pinMode(buttons[i].pin, INPUT_PULLUP);
    pinMode(buttons[i].ledPin, OUTPUT);
    digitalWrite(buttons[i].ledPin, LOW);
  }
  pinMode(LED_STATUS_PIN, OUTPUT);

  // Boot animation
  for (int i = 0; i < NUM_BUTTONS; i++) {
    digitalWrite(buttons[i].ledPin, HIGH);
    delay(100);
    digitalWrite(buttons[i].ledPin, LOW);
  }

  // Initialize Wi-Fi in station mode (required for ESP-NOW)
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();

  Serial.print("📡 MAC Address: ");
  Serial.println(WiFi.macAddress());

  // Initialize ESP-NOW
  if (esp_now_init() != ESP_OK) {
    Serial.println("❌ ESP-NOW init failed!");
    return;
  }

  // Register callbacks
  esp_now_register_send_cb(onDataSent);
  esp_now_register_recv_cb(onDataReceived);

  // Add gateway as peer
  esp_now_peer_info_t peerInfo = {};
  memcpy(peerInfo.peer_addr, GATEWAY_MAC, 6);
  peerInfo.channel = ESPNOW_CHANNEL;
  peerInfo.encrypt = false;

  if (esp_now_add_peer(&peerInfo) != ESP_OK) {
    Serial.println("❌ Failed to add gateway peer");
    return;
  }

  Serial.println("✅ ESP-NOW initialized");
  cubeState = STATE_INIT;

  // Auto-join session
  delay(1000);
  joinSession();
}

// ─── MAIN LOOP ──────────────────────────────────────────────

void loop() {
  unsigned long now = millis();

  // ── Button reading ──
  if (cubeState == STATE_ANSWERING) {
    for (int i = 0; i < NUM_BUTTONS; i++) {
      bool currentState = digitalRead(buttons[i].pin);

      // Detect press (HIGH → LOW with debounce)
      if (currentState == LOW && buttons[i].lastState == HIGH) {
        if (now - lastButtonPress > DEBOUNCE_MS) {
          lastButtonPress = now;
          sendAnswer(buttons[i].answer);
        }
      }
      buttons[i].lastState = currentState;
    }
  }

  // ── Heartbeat ──
  if ((cubeState == STATE_WAITING || cubeState == STATE_ANSWERING || cubeState == STATE_ANSWERED) &&
      (now - lastHeartbeat > HEARTBEAT_INTERVAL_MS)) {
    sendHeartbeat();
    lastHeartbeat = now;
  }

  // ── Retry join if needed ──
  if (cubeState == STATE_INIT && now > 5000) {
    static unsigned long lastJoinAttempt = 0;
    if (now - lastJoinAttempt > 3000) {
      lastJoinAttempt = now;
      joinSession();
    }
  }

  // ── Status LED blink patterns ──
  switch (cubeState) {
    case STATE_INIT:
    case STATE_JOINING:
      // Slow blink — connecting
      setStatusLED((now / 500) % 2 == 0);
      break;
    case STATE_WAITING:
      // Solid on — connected, waiting
      setStatusLED(true);
      break;
    case STATE_ANSWERING:
      // Fast blink — answer now!
      setStatusLED((now / 150) % 2 == 0);
      break;
    case STATE_ANSWERED:
      // Solid on
      setStatusLED(true);
      break;
    case STATE_DONE:
      // Off
      setStatusLED(false);
      break;
  }

  delay(10); // Small yield
}
