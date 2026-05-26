/**
 * CubeQuest — ESP-NOW Gateway Firmware
 * 
 * This ESP32 acts as a bridge between student cubes (ESP-NOW) and
 * the CubeQuest backend (WebSocket/Socket.IO).
 * 
 * Architecture:
 *   Student Cubes ──ESP-NOW──> Gateway ──WebSocket──> Backend Server
 *   Student Cubes <──ESP-NOW── Gateway <──WebSocket── Backend Server
 * 
 * The gateway:
 *   1. Connects to Wi-Fi (classroom network)
 *   2. Connects to backend via Socket.IO WebSocket
 *   3. Listens for ESP-NOW messages from student cubes
 *   4. Forwards messages to backend as Socket.IO events
 *   5. Receives responses from backend
 *   6. Forwards responses back to cubes via ESP-NOW
 */

#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <WebSocketsClient.h>
#include <ArduinoJson.h>
#include "config.h"

// ─── TYPES ──────────────────────────────────────────────────

// Must match student cube structs exactly
typedef struct {
  char type[16];
  char cubeId[16];
  char sessionId[8];
  char data[32];
  char teamName[32];
} CubeMessage;

typedef struct {
  char type[16];
  char data[64];
  uint8_t questionIdx;
  uint8_t timeLimit;
} GatewayMessage;

// Track connected cubes and their MAC addresses
struct CubeInfo {
  char cubeId[16];
  uint8_t mac[6];
  bool active;
};

#define MAX_CUBES 40
CubeInfo connectedCubes[MAX_CUBES];
int cubeCount = 0;

// ─── GLOBALS ────────────────────────────────────────────────

WebSocketsClient webSocket;
bool wsConnected = false;
unsigned long lastHeartbeat = 0;

// ─── CUBE MAC TRACKING ──────────────────────────────────────

int findCubeByMac(const uint8_t *mac) {
  for (int i = 0; i < cubeCount; i++) {
    if (memcmp(connectedCubes[i].mac, mac, 6) == 0) return i;
  }
  return -1;
}

int findCubeById(const char *cubeId) {
  for (int i = 0; i < cubeCount; i++) {
    if (strcmp(connectedCubes[i].cubeId, cubeId) == 0) return i;
  }
  return -1;
}

void registerCube(const uint8_t *mac, const char *cubeId) {
  int idx = findCubeByMac(mac);
  if (idx >= 0) {
    connectedCubes[idx].active = true;
    return;
  }

  if (cubeCount >= MAX_CUBES) {
    Serial.println("⚠️ Max cubes reached!");
    return;
  }

  memcpy(connectedCubes[cubeCount].mac, mac, 6);
  strncpy(connectedCubes[cubeCount].cubeId, cubeId, 15);
  connectedCubes[cubeCount].active = true;

  // Add as ESP-NOW peer for sending responses back
  esp_now_peer_info_t peerInfo = {};
  memcpy(peerInfo.peer_addr, mac, 6);
  peerInfo.channel = ESPNOW_CHANNEL;
  peerInfo.encrypt = false;
  esp_now_add_peer(&peerInfo);

  cubeCount++;
  Serial.printf("🟦 Registered cube: %s (total: %d)\n", cubeId, cubeCount);
}

// ─── SEND TO CUBE VIA ESP-NOW ───────────────────────────────

void sendToCube(const char *cubeId, const char *type, const char *data, uint8_t qIdx, uint8_t timeLimit) {
  int idx = findCubeById(cubeId);
  if (idx < 0) {
    Serial.printf("⚠️ Cube %s not found!\n", cubeId);
    return;
  }

  GatewayMessage resp;
  strncpy(resp.type, type, 15);
  strncpy(resp.data, data ? data : "", 63);
  resp.questionIdx = qIdx;
  resp.timeLimit = timeLimit;

  esp_now_send(connectedCubes[idx].mac, (uint8_t *)&resp, sizeof(resp));
  Serial.printf("📡→🟦 Sent to %s: type=%s\n", cubeId, type);
}

// Broadcast to all connected cubes
void broadcastToCubes(const char *type, const char *data, uint8_t qIdx, uint8_t timeLimit) {
  GatewayMessage resp;
  strncpy(resp.type, type, 15);
  strncpy(resp.data, data ? data : "", 63);
  resp.questionIdx = qIdx;
  resp.timeLimit = timeLimit;

  for (int i = 0; i < cubeCount; i++) {
    if (connectedCubes[i].active) {
      esp_now_send(connectedCubes[i].mac, (uint8_t *)&resp, sizeof(resp));
    }
  }
  Serial.printf("📡→📢 Broadcast: type=%s to %d cubes\n", type, cubeCount);
}

// ─── ESP-NOW RECEIVE (from cubes) ───────────────────────────

void onEspNowReceive(const esp_now_recv_info_t *info, const uint8_t *incomingData, int len) {
  CubeMessage msg;
  memcpy(&msg, incomingData, sizeof(msg));

  Serial.printf("📡 ESP-NOW from cube: type=%s, cubeId=%s\n", msg.type, msg.cubeId);

  // Register cube MAC
  registerCube(info->src_addr, msg.cubeId);

  // Forward to backend via WebSocket
  if (!wsConnected) {
    Serial.println("⚠️ WebSocket not connected — cannot forward");
    return;
  }

  JsonDocument doc;

  if (strcmp(msg.type, "join") == 0) {
    // Forward join request
    doc["cubeId"] = msg.cubeId;
    doc["sessionId"] = msg.sessionId; 
    doc["teamName"] = msg.teamName;

    String jsonStr;
    serializeJson(doc, jsonStr);
    // Socket.IO format: event name + JSON data
    webSocket.sendTXT("42[\"gateway:cubeJoin\"," + jsonStr + "]");
    Serial.printf("📤 Forwarded join: %s → session %s\n", msg.cubeId, msg.sessionId);
  }
  else if (strcmp(msg.type, "answer") == 0) {
    doc["cubeId"] = msg.cubeId;
    doc["sessionId"] = msg.sessionId;
    doc["answer"] = String(msg.data);

    String jsonStr;
    serializeJson(doc, jsonStr);
    webSocket.sendTXT("42[\"gateway:cubeAnswer\"," + jsonStr + "]");
    Serial.printf("📤 Forwarded answer: %s → %s\n", msg.cubeId, msg.data);
  }
  else if (strcmp(msg.type, "heartbeat") == 0) {
    doc["cubeId"] = msg.cubeId;
    doc["sessionId"] = msg.sessionId;

    String jsonStr;
    serializeJson(doc, jsonStr);
    webSocket.sendTXT("42[\"gateway:cubeHeartbeat\"," + jsonStr + "]");
  }
}

// ─── WEBSOCKET EVENT HANDLER (from backend) ─────────────────

void onWebSocketEvent(WStype_t type, uint8_t *payload, size_t length) {
  switch (type) {
    case WStype_DISCONNECTED:
      wsConnected = false;
      digitalWrite(LED_PIN, LOW);
      Serial.println("🔌 WebSocket disconnected");
      break;

    case WStype_CONNECTED:
      wsConnected = true;
      digitalWrite(LED_PIN, HIGH);
      Serial.println("🔌 WebSocket connected!");

      // Register as gateway with Socket.IO handshake
      {
        JsonDocument doc;
        doc["gatewayId"] = GATEWAY_ID;
        String jsonStr;
        serializeJson(doc, jsonStr);
        webSocket.sendTXT("42[\"gateway:register\"," + jsonStr + "]");
      }
      break;

    case WStype_TEXT: {
      String message = String((char *)payload);

      // Socket.IO protocol: messages start with "42" for event type
      if (!message.startsWith("42")) {
        // Handle Socket.IO handshake/ping messages
        if (message.startsWith("0")) {
          // Connection established — send Socket.IO upgrade
        }
        if (message == "2") {
          webSocket.sendTXT("3"); // Pong
        }
        break;
      }

      // Parse Socket.IO event: 42["eventName",{data}]
      String eventData = message.substring(2); // Remove "42"
      
      // Parse the JSON array
      JsonDocument doc;
      DeserializationError error = deserializeJson(doc, eventData);
      if (error) {
        Serial.printf("⚠️ JSON parse error: %s\n", error.c_str());
        break;
      }

      String eventName = doc[0].as<String>();
      JsonObject data = doc[1].as<JsonObject>();

      Serial.printf("📨 WS Event: %s\n", eventName.c_str());

      // Handle gateway-specific responses
      if (eventName == "gateway:response") {
        String cubeId = data["cubeId"].as<String>();
        String event = data["event"].as<String>();
        
        if (event == "session:joined") {
          sendToCube(cubeId.c_str(), "joined", "", 0, 0);
        }
        else if (event == "answer:ack") {
          sendToCube(cubeId.c_str(), "ack", "", 0, 0);
        }
      }
      // Handle broadcast events (question start/end, session end)
      else if (eventName == "question:start") {
        uint8_t qIdx = data["questionIndex"] | 0;
        uint8_t timeLimit = data["timeLimit"] | 20;
        broadcastToCubes("q_start", "", qIdx, timeLimit);
      }
      else if (eventName == "question:end") {
        uint8_t qIdx = data["questionIndex"] | 0;
        String correctAnswer = data["correctAnswer"].as<String>();
        broadcastToCubes("q_end", correctAnswer.c_str(), qIdx, 0);
      }
      else if (eventName == "session:end") {
        broadcastToCubes("session_end", "", 0, 0);
      }

      break;
    }

    case WStype_PING:
      break;
    case WStype_PONG:
      break;
    default:
      break;
  }
}

// ─── WI-FI CONNECTION ───────────────────────────────────────

void connectWiFi() {
  Serial.printf("📶 Connecting to Wi-Fi: %s\n", WIFI_SSID);

  WiFi.mode(WIFI_AP_STA); // AP_STA mode for ESP-NOW + Wi-Fi
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
    if (millis() - start > WIFI_CONNECT_TIMEOUT_MS) {
      Serial.println("\n❌ Wi-Fi connection timeout!");
      return;
    }
  }

  Serial.println();
  Serial.printf("✅ Wi-Fi connected! IP: %s\n", WiFi.localIP().toString().c_str());
  Serial.printf("📡 MAC Address: %s\n", WiFi.macAddress().c_str());

  // Set ESP-NOW channel to match Wi-Fi channel
  uint8_t primaryChan;
  wifi_second_chan_t secondChan;
  esp_wifi_get_channel(&primaryChan, &secondChan);
  Serial.printf("📡 Wi-Fi Channel: %d\n", primaryChan);
}

// ─── SETUP ──────────────────────────────────────────────────

void setup() {
  Serial.begin(115200);
  Serial.println("\n╔══════════════════════════════════╗");
  Serial.println("║    🌉 CubeQuest Gateway          ║");
  Serial.printf("║    ID: %-25s║\n", GATEWAY_ID);
  Serial.println("║    ESP-NOW → WebSocket Bridge    ║");
  Serial.println("╚══════════════════════════════════╝\n");

  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);

  // Connect to Wi-Fi
  connectWiFi();

  // Initialize ESP-NOW
  if (esp_now_init() != ESP_OK) {
    Serial.println("❌ ESP-NOW init failed!");
    return;
  }
  esp_now_register_recv_cb(onEspNowReceive);
  Serial.println("✅ ESP-NOW initialized");

  // Connect WebSocket to backend (Socket.IO)
  // Socket.IO uses /socket.io/?EIO=4&transport=websocket path
  webSocket.begin(SERVER_HOST, SERVER_PORT, "/socket.io/?EIO=4&transport=websocket");
  webSocket.onEvent(onWebSocketEvent);
  webSocket.setReconnectInterval(RECONNECT_INTERVAL_MS);
  Serial.printf("🔌 Connecting WebSocket to %s:%d...\n", SERVER_HOST, SERVER_PORT);
}

// ─── MAIN LOOP ──────────────────────────────────────────────

void loop() {
  webSocket.loop();

  // Reconnect Wi-Fi if lost
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("⚠️ Wi-Fi lost! Reconnecting...");
    connectWiFi();
  }

  // Status LED
  if (wsConnected) {
    digitalWrite(LED_PIN, HIGH);
  } else {
    // Blink if not connected to websocket
    digitalWrite(LED_PIN, (millis() / 300) % 2 == 0 ? HIGH : LOW);
  }

  delay(10);
}
