package room

import (
	"encoding/json"
	"os"
	"sort"
	"strings"
	"sync"
)

type LeaderboardEntry struct {
	Token  string `json:"token,omitempty"`
	Name   string `json:"name"`
	Wins   int    `json:"wins"`
	KOs    int    `json:"kos"`
	Games  int    `json:"games"`
	PetIdx int    `json:"petIdx"`
}

type Leaderboard struct {
	mu      sync.RWMutex
	path    string
	entries map[string]*LeaderboardEntry
}

func NewLeaderboard(path string) *Leaderboard {
	lb := &Leaderboard{
		path:    path,
		entries: make(map[string]*LeaderboardEntry),
	}
	lb.load()
	return lb
}

func (lb *Leaderboard) load() {
	raw, err := os.ReadFile(lb.path)
	if err != nil {
		return
	}
	var list []*LeaderboardEntry
	if err := json.Unmarshal(raw, &list); err != nil {
		return
	}
	for _, e := range list {
		if e != nil && e.Name != "" {
			key := strings.ToLower(e.Name)
			if e.Token != "" {
				key = "tok:" + e.Token
			}
			lb.entries[key] = e
		}
	}
}

func (lb *Leaderboard) saveLocked() {
	list := make([]*LeaderboardEntry, 0, len(lb.entries))
	for _, e := range lb.entries {
		list = append(list, e)
	}
	if raw, err := json.MarshalIndent(list, "", "  "); err == nil {
		_ = os.WriteFile(lb.path, raw, 0644)
	}
}

func (lb *Leaderboard) RecordMatch(token, name string, petIdx, kos int, won bool) {
	clean := strings.TrimSpace(name)
	if clean == "" {
		return
	}
	cleanTok := strings.TrimSpace(token)
	key := strings.ToLower(clean)
	if cleanTok != "" {
		key = "tok:" + cleanTok
	}
	lb.mu.Lock()
	defer lb.mu.Unlock()
	e, ok := lb.entries[key]
	if !ok {
		e = &LeaderboardEntry{Token: cleanTok, Name: clean}
		lb.entries[key] = e
	}
	e.Name = clean
	e.PetIdx = petIdx
	e.Games++
	e.KOs += kos
	if won {
		e.Wins++
	}
	lb.saveLocked()
}

func (lb *Leaderboard) Top(limit int) []LeaderboardEntry {
	lb.mu.RLock()
	defer lb.mu.RUnlock()
	list := make([]LeaderboardEntry, 0, len(lb.entries))
	for _, e := range lb.entries {
		list = append(list, *e)
	}
	sort.Slice(list, func(i, j int) bool {
		if list[i].Wins != list[j].Wins {
			return list[i].Wins > list[j].Wins
		}
		if list[i].KOs != list[j].KOs {
			return list[i].KOs > list[j].KOs
		}
		return list[i].Games > list[j].Games
	})
	if limit > 0 && len(list) > limit {
		list = list[:limit]
	}
	return list
}
