package games

// PlayerInput represents a player's directional input, aim angle, action, and charge state for a tick.
type PlayerInput struct {
	PlayerID string  `json:"playerId"`
	DirX     float64 `json:"dirX"`
	DirY     float64 `json:"dirY"`
	Action   string  `json:"action"`
	Charge   float64 `json:"charge,omitempty"`
	Aim      float64 `json:"aim,omitempty"`
}

// MiniGame defines the standard interface for all mini-games in Pixel Party.
type MiniGame interface {
	Init(playerIDs []string)
	HandleInput(input PlayerInput)
	Update(dt float64) bool
	GetState() any
}
