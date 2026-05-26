# 🎮 CubeQuest

> Real-time classroom quiz system with physical smart cubes.  
> Like Kahoot, but students use ESP32-based cubes instead of phones.

## 🏗️ Architecture

```
Student Cubes ──ESP-NOW──> Gateway ESP32 ──WebSocket──> Backend ──WebSocket──> Wall Board
                                                          ↕                     
                                                     Dashboard                  
                                                          ↕                     
                                                      Firebase                  
```

## 📁 Project Structure

```
cubequest/
├── backend/          # Node.js + Express + Socket.IO server
├── apps/
│   ├── dashboard/    # Teacher Dashboard (React + Vite)
│   └── wallboard/    # Wall Board Display (React + Vite)
└── firmware/
    ├── student-cube/ # Student cube ESP32 firmware (ESP-NOW)
    └── gateway/      # Gateway ESP32 firmware (ESP-NOW ↔ WebSocket)
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm
- Firebase project (for auth & database)
- PlatformIO (for ESP32 firmware)

### 1. Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your Firebase service account key path
npm install
npm run dev
```

### 2. Teacher Dashboard

```bash
cd apps/dashboard
npm install
npm run dev
# Opens at http://localhost:5173
```

### 3. Wall Board

```bash
cd apps/wallboard
npm install
npm run dev
# Opens at http://localhost:5174
```

### 4. ESP32 Firmware

1. **Gateway**: Edit `firmware/gateway/src/config.h` with your Wi-Fi and server IP
2. **Student Cube**: Edit `firmware/student-cube/src/config.h` with gateway MAC and session PIN
3. Flash using PlatformIO

## 🎮 How To Play

1. **Create a quiz** in the Teacher Dashboard
2. **Start a session** → get a 6-digit PIN
3. **Open the Wall Board** → enter the PIN
4. **Power on cubes** → they auto-join via ESP-NOW gateway
5. **Start the quiz** from the dashboard
6. **Students press buttons** on cubes (A/B/C/D)
7. **Watch scores** update in real-time on the wall board!

## ⚡ Dev Mode

The platform works without Firebase for development:
- Click **"Dev Mode (Skip Login)"** on the dashboard login page
- All data is stored in-memory on the backend

## 🔧 Tech Stack

| Component | Technology |
|-----------|-----------|
| Backend | Node.js, Express, Socket.IO |
| Database | Firebase (Firestore + Auth) |
| Dashboard | React 18, Vite, Zustand |
| Wall Board | React 18, Vite, Framer Motion |
| Firmware | Arduino/ESP32, ESP-NOW |
| Communication | ESP-NOW (cubes↔gateway), WebSocket (gateway↔backend↔web clients) |
