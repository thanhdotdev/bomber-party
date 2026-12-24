package room

import (
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"strings"
	"sync"
	"time"

	"github.com/gorilla/websocket"

	"pixel-party/internal/games"
	"pixel-party/internal/games/fallingtiles"
)

const (
	MaxPlayers = 16
	TickPeriod = 50 * time.Millisecond // 20 ticks/s (dt = 0.05s)
	TickDT     = 0.05
	writeWait  = 5 * time.Second
	pongWait   = 30 * time.Second
	pingPeriod = 15 * time.Second
)

const (
	PhaseLobby     = "lobby"
	PhaseCountdown = "countdown"
	PhasePlaying   = "playing"
	PhaseRoundOver = "round_over"
)

// ClientMessage is the JSON command sent by browser clients.
type ClientMessage struct {
	Type     string  `json:"type"`
	DirX     float64 `json:"dirX,omitempty"`
	DirY     float64 `json:"dirY,omitempty"`
	Action   string  `json:"action,omitempty"`
	Name     string  `json:"name,omitempty"`
	Count    int     `json:"count,omitempty"`
	MapID    string  `json:"mapId,omitempty"`
	Mode     string  `json:"mode,omitempty"`
	Color    int     `json:"color,omitempty"`
	Hat      int     `json:"hat,omitempty"`
	BombSkin string  `json:"bombSkin,omitempty"`
	FireSkin string  `json:"fireSkin,omitempty"`
}

// LobbyMember is shown in the room waiting list so friends see who joined.
type LobbyMember struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	IsBot bool   `json:"isBot"`
	Color int    `json:"color"`
	Hat   int    `json:"hat"`
}

// ServerMessage is the JSON envelope pushed to browser clients.
type ServerMessage struct {
	Type        string        `json:"type"`
	PlayerID    string        `json:"playerId,omitempty"`
	RoomID      string        `json:"roomId,omitempty"`
	HostID      string        `json:"hostId,omitempty"`
	Phase       string        `json:"phase,omitempty"`
	Mode        string        `json:"mode,omitempty"`
	SelectedMap string        `json:"selectedMap,omitempty"`
	Countdown   int           `json:"countdown,omitempty"`
	Message     string        `json:"message,omitempty"`
	Members     []LobbyMember `json:"members,omitempty"`
	State       any           `json:"state,omitempty"`
}

type Client struct {
	ID    string
	Name  string
	Token string
	Room  *Room
	Conn  *websocket.Conn
	Send  chan []byte
}

type participant struct {
	ID       string
	Name     string
	Token    string
	IsBot    bool
	Color    int
	Hat      int
	BombSkin string
	FireSkin string
}

type actionEvent struct {
	client *Client
	msg    ClientMessage
}

type RoomSummary struct {
	ID      string `json:"id"`
	Humans  int    `json:"humans"`
	Total   int    `json:"total"`
	Phase   string `json:"phase"`
	MapName string `json:"mapName"`
	Mode    string `json:"mode"`
}

const emptyRoomTTL = 60 * time.Second

// Room runs a dedicated 20Hz Bomber Party 3D loop on its own Goroutine.
type Room struct {
	ID            string
	manager       *Manager
	bomberGame    *fallingtiles.Game
	phase         string
	hostID        string
	countdown     float64
	emptySince    time.Time
	clients       map[string]*Client
	participants  []*participant
	botSeq        int
	summaryMu     sync.RWMutex
	cachedSummary RoomSummary
	register      chan *Client
	unregister    chan *Client
	inputs        chan games.PlayerInput
	actions       chan actionEvent
	stop          chan struct{}
}

func NewRoom(id string, mgr *Manager) *Room {
	r := &Room{
		ID:         id,
		manager:    mgr,
		bomberGame: fallingtiles.New(),
		phase:      PhaseLobby,
		emptySince: time.Now(),
		clients:    make(map[string]*Client),
		register:   make(chan *Client, 32),
		unregister: make(chan *Client, 32),
		inputs:     make(chan games.PlayerInput, 256),
		actions:    make(chan actionEvent, 64),
		stop:       make(chan struct{}),
	}
	r.updateSummary()
	go r.Run()
	return r
}

func (r *Room) Run() {
	ticker := time.NewTicker(TickPeriod)
	defer ticker.Stop()

	log.Printf("[room:%s] started dedicated Bomber 3D goroutine (20 ticks/s)", r.ID)

	for {
		select {
		case c := <-r.register:
			if len(r.participants) >= MaxPlayers {
				r.sendToClient(c, ServerMessage{Type: "error", Message: "Phòng đã đầy (tối đa 16 người)"})
				close(c.Send)
				continue
			}
			r.emptySince = time.Time{}
			r.clients[c.ID] = c
			r.participants = append(r.participants, &participant{
				ID: c.ID, Name: c.Name, Token: c.Token, IsBot: false, Color: len(r.participants) % 6, Hat: 0,
			})
			if r.hostID == "" {
				r.hostID = c.ID
			}
			if r.phase == PhaseLobby {
				r.syncLobbyPlayers()
			}
			r.updateSummary()
			r.sendToClient(c, ServerMessage{
				Type:        "welcome",
				PlayerID:    c.ID,
				RoomID:      r.ID,
				HostID:      r.hostID,
				Phase:       r.phase,
				Mode:        r.bomberGame.ActiveMode(),
				SelectedMap: r.bomberGame.SelectedMapID(),
				Members:     r.lobbyMembers(),
			})
			if r.phase != PhaseLobby {
				r.sendToClient(c, ServerMessage{
					Type:    "notice",
					Message: "👀 Trận đang diễn ra — Bạn đang xem với tư cách Khán giả và sẽ vào ở ván sau!",
				})
			}
			log.Printf("[room:%s] joined: %s (%s) | players=%d | phase=%s", r.ID, c.ID, c.Name, len(r.participants), r.phase)

		case c := <-r.unregister:
			if _, ok := r.clients[c.ID]; ok {
				delete(r.clients, c.ID)
				r.removeParticipant(c.ID)
				close(c.Send)
				if r.hostID == c.ID {
					r.hostID = r.pickNextHost()
				}
				if len(r.clients) == 0 {
					r.clearBots()
					r.phase = PhaseLobby
					r.hostID = ""
					r.emptySince = time.Now()
				}
				if r.phase == PhaseLobby {
					r.syncLobbyPlayers()
				}
				r.updateSummary()
			}

		case inp := <-r.inputs:
			if r.phase == PhasePlaying || r.phase == PhaseLobby || strings.HasPrefix(inp.Action, "emote:") {
				r.bomberGame.HandleInput(inp)
			}

		case act := <-r.actions:
			r.handleAction(act.client, act.msg)
			r.updateSummary()

		case <-ticker.C:
			if len(r.clients) == 0 && !r.emptySince.IsZero() && time.Since(r.emptySince) >= emptyRoomTTL {
				if r.manager != nil && r.manager.RemoveRoomIfMatch(r.ID, r) {
					log.Printf("[room:%s] cleaned up idle empty room", r.ID)
					return
				}
			}
			r.tick()
			r.broadcastState()

		case <-r.stop:
			return
		}
	}
}

func (r *Room) tick() {
	switch r.phase {
	case PhaseLobby:
		// Interactive 3D Social Hub: players can walk around, wave & chat in the lobby!
		r.bomberGame.UpdateLobbyHub(TickDT)
	case PhaseCountdown:
		r.countdown -= TickDT
		if r.countdown <= 0 {
			r.countdown = 0
			r.phase = PhasePlaying
		}
	case PhasePlaying:
		if r.bomberGame.Update(TickDT) {
			r.phase = PhaseRoundOver
			r.recordLeaderboard()
			r.updateSummary()
			log.Printf("[room:%s] Bomber round finished", r.ID)
		}
	}
}

func (r *Room) recordLeaderboard() {
	if r.manager == nil || r.manager.Leaderboard == nil {
		return
	}
	tokenByID := make(map[string]string, len(r.participants))
	for _, pt := range r.participants {
		if !pt.IsBot {
			tokenByID[pt.ID] = pt.Token
		}
	}
	results := r.bomberGame.HumanResults()
	for _, res := range results {
		r.manager.Leaderboard.RecordMatch(tokenByID[res.ID], res.Name, res.PetIdx, res.KO, res.Won)
	}
}

func (r *Room) pickNextHost() string {
	for _, pt := range r.participants {
		if !pt.IsBot {
			return pt.ID
		}
	}
	return ""
}

func (r *Room) updateSummary() {
	humans := 0
	for _, pt := range r.participants {
		if !pt.IsBot {
			humans++
		}
	}
	snap := RoomSummary{
		ID:      r.ID,
		Humans:  humans,
		Total:   len(r.participants),
		Phase:   r.phase,
		MapName: r.bomberGame.ActiveMapName(),
		Mode:    r.bomberGame.ActiveMode(),
	}
	r.summaryMu.Lock()
	r.cachedSummary = snap
	r.summaryMu.Unlock()
}

func (r *Room) Summary() RoomSummary {
	r.summaryMu.RLock()
	defer r.summaryMu.RUnlock()
	return r.cachedSummary
}

func (r *Room) handleAction(c *Client, msg ClientMessage) {
	switch msg.Type {
	case "set_name":
		clean := strings.TrimSpace(msg.Name)
		if clean == "" {
			return
		}
		if len([]rune(clean)) > 14 {
			clean = string([]rune(clean)[:14])
		}
		c.Name = clean
		for _, p := range r.participants {
			if p.ID == c.ID {
				p.Name = clean
				break
			}
		}
		r.bomberGame.SetPlayerMeta(c.ID, clean, false)

	case "set_cosmetic":
		for _, p := range r.participants {
			if p.ID == c.ID {
				p.Color = msg.Color
				p.Hat = msg.Hat
				p.BombSkin = msg.BombSkin
				p.FireSkin = msg.FireSkin
				break
			}
		}
		r.bomberGame.SetPlayerCosmetic(c.ID, msg.Color, msg.Hat, msg.BombSkin, msg.FireSkin)

	case "set_map":
		if r.hostID != "" && c.ID != r.hostID {
			r.sendToClient(c, ServerMessage{Type: "notice", Message: "👑 Chỉ Chủ phòng mới có thể đổi bản đồ!"})
			return
		}
		r.bomberGame.SetMap(msg.MapID)
		if r.phase == PhaseLobby {
			r.syncLobbyPlayers()
		}

	case "set_mode":
		if r.hostID != "" && c.ID != r.hostID {
			r.sendToClient(c, ServerMessage{Type: "notice", Message: "👑 Chỉ Chủ phòng mới có thể đổi chế độ chơi!"})
			return
		}
		r.bomberGame.SetMode(msg.Mode)
		if r.phase == PhaseLobby {
			r.syncLobbyPlayers()
		}

	case "configure_and_start":
		if r.hostID != "" && c.ID != r.hostID {
			r.sendToClient(c, ServerMessage{Type: "notice", Message: "👑 Chờ Chủ phòng bấm bắt đầu trận!"})
			return
		}
		if msg.Name != "" {
			clean := strings.TrimSpace(msg.Name)
			if len([]rune(clean)) > 14 {
				clean = string([]rune(clean)[:14])
			}
			c.Name = clean
			for _, p := range r.participants {
				if p.ID == c.ID {
					p.Name = clean
					p.Color = msg.Color
					p.Hat = msg.Hat
					p.BombSkin = msg.BombSkin
					p.FireSkin = msg.FireSkin
					break
				}
			}
			r.bomberGame.SetPlayerMeta(c.ID, clean, false)
		}
		r.bomberGame.SetPlayerCosmetic(c.ID, msg.Color, msg.Hat, msg.BombSkin, msg.FireSkin)
		if msg.MapID != "" {
			r.bomberGame.SetMap(msg.MapID)
		}
		if msg.Mode != "" {
			r.bomberGame.SetMode(msg.Mode)
		}
		r.clearBots()
		targetBots := msg.Count
		if targetBots < 0 {
			targetBots = 0
		}
		for i := 0; i < targetBots && len(r.participants) < MaxPlayers; i++ {
			r.addOneBot()
		}
		r.startRound()

	case "add_bot":
		if r.hostID != "" && c.ID != r.hostID {
			r.sendToClient(c, ServerMessage{Type: "notice", Message: "👑 Chỉ Chủ phòng mới có thể thêm Bot!"})
			return
		}
		count := msg.Count
		if count <= 0 {
			count = 1
		}
		added := 0
		for i := 0; i < count && len(r.participants) < MaxPlayers; i++ {
			r.addOneBot()
			added++
		}
		if r.phase == PhaseLobby {
			r.syncLobbyPlayers()
		} else if added > 0 {
			r.sendToClient(c, ServerMessage{Type: "notice", Message: fmt.Sprintf("🤖 Đã thêm %d Bot — sẽ tham gia ở ván tiếp theo!", added)})
		} else {
			r.sendToClient(c, ServerMessage{Type: "notice", Message: "⚠️ Phòng đã đủ tối đa 16 người!"})
		}

	case "clear_bots":
		if r.hostID != "" && c.ID != r.hostID {
			return
		}
		r.clearBots()
		r.phase = PhaseLobby
		r.syncLobbyPlayers()

	case "back_to_lobby":
		if r.hostID != "" && c.ID != r.hostID {
			r.sendToClient(c, ServerMessage{Type: "notice", Message: "👑 Chỉ Chủ phòng mới có thể đưa cả phòng về Sảnh!"})
			return
		}
		r.phase = PhaseLobby
		r.syncLobbyPlayers()

	case "start_game", "play_again":
		if r.hostID != "" && c.ID != r.hostID {
			r.sendToClient(c, ServerMessage{Type: "notice", Message: "👑 Chờ Chủ phòng bắt đầu ván mới!"})
			return
		}
		if len(r.participants) == 0 {
			return
		}
		r.startRound()
	}
}

func (r *Room) addOneBot() {
	r.botSeq++
	botID := fmt.Sprintf("bot-%d", r.botSeq)
	botName := fmt.Sprintf("Bot %d", r.botSeq)
	r.participants = append(r.participants, &participant{
		ID: botID, Name: botName, IsBot: true, Color: r.botSeq % 6, Hat: r.botSeq % 4,
	})
}

func (r *Room) clearBots() {
	kept := r.participants[:0]
	for _, p := range r.participants {
		if !p.IsBot {
			kept = append(kept, p)
		}
	}
	r.participants = kept
	r.botSeq = 0
}

func (r *Room) removeParticipant(id string) {
	for i, p := range r.participants {
		if p.ID == id {
			r.participants = append(r.participants[:i], r.participants[i+1:]...)
			return
		}
	}
}

func (r *Room) lobbyMembers() []LobbyMember {
	out := make([]LobbyMember, 0, len(r.participants))
	for _, p := range r.participants {
		out = append(out, LobbyMember{
			ID: p.ID, Name: p.Name, IsBot: p.IsBot, Color: p.Color, Hat: p.Hat,
		})
	}
	return out
}

func (r *Room) syncLobbyPlayers() {
	ids := make([]string, 0, len(r.participants))
	for _, p := range r.participants {
		r.bomberGame.SetPlayerMeta(p.ID, p.Name, p.IsBot)
		r.bomberGame.SetPlayerCosmetic(p.ID, p.Color, p.Hat, p.BombSkin, p.FireSkin)
		ids = append(ids, p.ID)
	}
	r.bomberGame.Init(ids)
}

func (r *Room) startRound() {
	r.syncLobbyPlayers()
	r.phase = PhaseCountdown
	r.countdown = 3.0
}

func (r *Room) sendToClient(c *Client, msg ServerMessage) {
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	select {
	case c.Send <- data:
	default:
	}
}

func (r *Room) broadcastState() {
	if len(r.clients) == 0 {
		return
	}
	cdInt := 0
	if r.phase == PhaseCountdown {
		cdInt = int(r.countdown) + 1
		if cdInt > 3 {
			cdInt = 3
		}
	}
	msg := ServerMessage{
		Type:        "state",
		RoomID:      r.ID,
		HostID:      r.hostID,
		Phase:       r.phase,
		Mode:        r.bomberGame.ActiveMode(),
		SelectedMap: r.bomberGame.SelectedMapID(),
		Countdown:   cdInt,
		State:       r.bomberGame.GetState(),
	}
	if r.phase == PhaseLobby {
		msg.Members = r.lobbyMembers()
	}
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	for _, c := range r.clients {
		select {
		case c.Send <- data:
		default:
		}
	}
}

func (r *Room) ServeClient(conn *websocket.Conn, id, name, token string) {
	c := &Client{
		ID:    id,
		Name:  name,
		Token: token,
		Room:  r,
		Conn:  conn,
		Send:  make(chan []byte, 32),
	}
	r.register <- c
	go c.writePump()
	go c.readPump()
}

func (c *Client) readPump() {
	defer func() {
		c.Room.unregister <- c
		_ = c.Conn.Close()
	}()
	c.Conn.SetReadLimit(4096)
	_ = c.Conn.SetReadDeadline(time.Now().Add(pongWait))
	c.Conn.SetPongHandler(func(string) error {
		return c.Conn.SetReadDeadline(time.Now().Add(pongWait))
	})

	for {
		_, raw, err := c.Conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseNormalClosure) {
				log.Printf("[client:%s] read error: %v", c.ID, err)
			}
			return
		}
		var msg ClientMessage
		if err := json.Unmarshal(raw, &msg); err != nil {
			continue
		}
		if msg.Type == "input" {
			c.Room.inputs <- games.PlayerInput{
				PlayerID: c.ID,
				DirX:     msg.DirX,
				DirY:     msg.DirY,
				Action:   msg.Action,
			}
		} else {
			c.Room.actions <- actionEvent{client: c, msg: msg}
		}
	}
}

func (c *Client) writePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		_ = c.Conn.Close()
	}()
	for {
		select {
		case msg, ok := <-c.Send:
			_ = c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				_ = c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}
			if err := c.Conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		case <-ticker.C:
			_ = c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.Conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}

type Manager struct {
	mu          sync.RWMutex
	rooms       map[string]*Room
	seq         int
	rng         *rand.Rand
	Leaderboard *Leaderboard
}

func NewManager() *Manager {
	return &Manager{
		rooms:       make(map[string]*Room),
		rng:         rand.New(rand.NewSource(time.Now().UnixNano())),
		Leaderboard: NewLeaderboard("leaderboard.json"),
	}
}

func (m *Manager) ListPublicRooms() []RoomSummary {
	m.mu.RLock()
	defer m.mu.RUnlock()
	out := make([]RoomSummary, 0, len(m.rooms))
	for _, r := range m.rooms {
		s := r.Summary()
		if s.Humans > 0 {
			out = append(out, s)
		}
	}
	return out
}

func (m *Manager) genCode() string {
	const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	for {
		b := make([]byte, 4)
		for i := range b {
			b[i] = chars[m.rng.Intn(len(chars))]
		}
		code := string(b)
		if _, exists := m.rooms[code]; !exists {
			return code
		}
	}
}

func (m *Manager) GetOrCreate(roomID string) *Room {
	m.mu.Lock()
	defer m.mu.Unlock()
	clean := strings.ToUpper(strings.TrimSpace(roomID))
	if clean == "" || clean == "NEW" {
		clean = m.genCode()
	} else if len(clean) > 8 {
		clean = clean[:8]
	}
	if r, ok := m.rooms[clean]; ok {
		return r
	}
	r := NewRoom(clean, m)
	m.rooms[clean] = r
	return r
}

func (m *Manager) RemoveRoomIfMatch(id string, target *Room) bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	if cur, ok := m.rooms[id]; ok && cur == target {
		delete(m.rooms, id)
		return true
	}
	return false
}

func (m *Manager) NextPlayerID() string {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.seq++
	return fmt.Sprintf("p%d", m.seq)
}
