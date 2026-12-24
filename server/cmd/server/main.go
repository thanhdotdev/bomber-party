package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"github.com/gorilla/websocket"

	"pixel-party/internal/room"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 4096,
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

func findWebDir() string {
	candidates := []string{
		filepath.Join("..", "client", "dist"),
		filepath.Join("client", "dist"),
		"web",
		filepath.Join("..", "web"),
		filepath.Join("..", "..", "web"),
	}
	for _, dir := range candidates {
		if info, err := os.Stat(dir); err == nil && info.IsDir() {
			if abs, err := filepath.Abs(dir); err == nil {
				return abs
			}
			return dir
		}
	}
	return "web"
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	manager := room.NewManager()
	webDir := findWebDir()

	mux := http.NewServeMux()
	mux.HandleFunc("/ws", func(w http.ResponseWriter, r *http.Request) {
		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			log.Printf("websocket upgrade failed: %v", err)
			return
		}
		roomID := r.URL.Query().Get("room")
		name := strings.TrimSpace(r.URL.Query().Get("name"))
		token := strings.TrimSpace(r.URL.Query().Get("token"))
		if len(token) > 64 {
			token = token[:64]
		}
		playerID := manager.NextPlayerID()
		if name == "" {
			name = "Player"
		}
		rm := manager.GetOrCreate(roomID)
		rm.ServeClient(conn, playerID, name, token)
	})

	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"ok"}`))
	})
	mux.HandleFunc("/api/rooms", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(manager.ListPublicRooms())
	})
	mux.HandleFunc("/api/leaderboard", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(manager.Leaderboard.Top(15))
	})

	mux.Handle("/", http.FileServer(http.Dir(webDir)))

	addr := ":" + port
	log.Printf("Pixel Party server running at http://localhost%s (ws://localhost%s/ws)", addr, addr)
	log.Printf("Serving static web directory: %s", webDir)
	if err := http.ListenAndServe(addr, mux); err != nil {
		log.Fatalf("server error: %v", err)
	}
}
