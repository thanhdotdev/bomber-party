package fallingtiles

import (
	"fmt"
	"math"
	"math/rand"
	"sort"
	"strings"
	"time"

	"pixel-party/internal/games"
)

const (
	GridSize        = 19
	MaxPlayers      = 16
	BaseMoveSpeed   = 4.55 // tiles/sec (slightly snappier for wide 19x19 arena!)
	SpeedPerPickup  = 0.55
	MaxMoveSpeed    = 7.5
	BombFuseTime    = 2.2 // seconds before bomb detonates
	FireDuration    = 0.55
	BombSlideSpeed  = 8.8 // kicked bomb speed in tiles/sec
	SuddenDeathAt   = 50.0
	SDBlockInterval = 0.38 // seconds per falling steel block in Sudden Death
	MaxRoundSeconds = 135.0
	EmoteDuration   = 2.2
	PlayerHalfSize  = 0.34 // collision half-width in tiles
)

// Tile types sent in grid ([]uint8 of length 225)
const (
	TileFloor  uint8 = 0 // Walkable floor
	TileWall   uint8 = 1 // Indestructible 3D stone pillar / border
	TileCrate  uint8 = 2 // Destructible 3D wooden crate
	TileSudden uint8 = 3 // Sudden Death falling steel block
)

// Power-up types (8 classic Boom Online items + 3 iconic 3D Mounts!)
const (
	ItemBomb        = "BOMB"
	ItemFire        = "FIRE"
	ItemSpeed       = "SPEED"
	ItemKick        = "KICK"
	ItemShield      = "SHIELD"
	ItemThrow       = "THROW"
	ItemPierce      = "PIERCE"
	ItemNeedle      = "NEEDLE"
	ItemMountTurtle = "MOUNT_TURTLE"
	ItemMountUFO    = "MOUNT_UFO"
	ItemMountOwl    = "MOUNT_OWL"
)

// Map template IDs (7 creative interactive maps!)
const (
	MapRandom  = "random"
	MapClassic = "classic" // Thành Cổ Portal (Cổng dịch chuyển)
	MapFactory = "factory" // Xưởng Băng Chuyền (Cuốn người & bom)
	MapJungle  = "jungle"  // Rừng Rậm Bụi Cỏ (Nấp giấu bom)
	MapIce     = "ice"     // Sân Băng Siêu Tốc (Ô tăng tốc + mưa đồ)
	MapPirate  = "pirate"  // Tàu Cướp Biển (Boong gỗ + hầm dịch chuyển)
	MapDesert  = "desert"  // Đền Sa Mạc (Đài đuốc + cát tăng tốc)
	MapLego    = "lego"    // Thành Phố Lego (Gạch xếp hình + đường phố)
)

var mapNames = map[string]string{
	MapClassic: "🌀 Thành Cổ Portal",
	MapFactory: "🏭 Xưởng Băng Chuyền",
	MapJungle:  "🌿 Rừng Rậm Bụi Cỏ",
	MapIce:     "❄️ Sân Băng Siêu Tốc",
	MapPirate:  "🏴‍☠️ Tàu Cướp Biển",
	MapDesert:  "🏜️ Đền Sa Mạc",
	MapLego:    "🧱 Thành Phố Lego",
}

const (
	BubbleDuration = 5.0
	ConveyorSpeed  = 2.6
)

// MapFeature represents an interactive floor element (portal, conveyor, bush, boost).
type MapFeature struct {
	X    int    `json:"x"`
	Y    int    `json:"y"`
	Kind string `json:"k"` // "portalA", "portalB", "convR", "convL", "convU", "convD", "bush", "boost"
}

var emoteMap = map[string]string{
	"1":  "😂",
	"2":  "😈",
	"3":  "💀",
	"4":  "👋",
	"c1": "🆘 Cứu tui!",
	"c2": "🔥 Xông lên!",
	"c3": "⚠️ Cẩn thận!",
	"c4": "👏 GG!",
	"c5": "🏃 Chạy ngay!",
	"c6": "💚 Cảm ơn!",
}

type TileGrid []uint8

func (tg TileGrid) MarshalJSON() ([]byte, error) {
	if len(tg) == 0 {
		return []byte("[]"), nil
	}
	buf := make([]byte, 0, len(tg)*2+2)
	buf = append(buf, '[')
	for i, v := range tg {
		if i > 0 {
			buf = append(buf, ',')
		}
		buf = append(buf, '0'+v)
	}
	buf = append(buf, ']')
	return buf, nil
}

type bombEntity struct {
	id         int
	ownerID    string
	ownerTeam  int
	skin       string
	fireSkin   string
	x          float64 // tile coordinates (e.g. 1.5, 1.5 is center of tile 1,1)
	y          float64
	vx         float64 // non-zero when kicked!
	vy         float64
	fuse       float64
	fireRange  int
	pierce     bool
	isBossBomb bool
	airT       float64 // >0 while thrown in a parabolic arc over walls!
	airDur     float64
	airStartX  float64
	airStartY  float64
	airEndX    float64
	airEndY    float64
	portalCD   float64
	passableBy map[string]bool // players still standing on this bomb after placing it
}

type fireCell struct {
	ownerID   string
	ownerTeam int
	fireSkin  string
	isBoss    bool
	timer     float64
}

type bossEntity struct {
	alive    bool
	x        float64
	y        float64
	hp       int
	maxHP    int
	enraged  bool
	attackCD float64
	moveCD   float64
	goalX    float64
	goalY    float64
	hitFlash float64
}

type BossState struct {
	Alive   bool `json:"a"`
	X       int  `json:"x"`
	Y       int  `json:"y"`
	HP      int  `json:"hp"`
	MaxHP   int  `json:"mhp"`
	Enraged bool `json:"en,omitempty"`
	Hit     bool `json:"hit,omitempty"`
}

type FireState struct {
	Idx  int    `json:"i"`
	Skin string `json:"s,omitempty"`
}

type itemEntity struct {
	id   int
	gx   int
	gy   int
	kind string
}

type KillFeedEntry struct {
	ID     int    `json:"id"`
	Killer string `json:"k,omitempty"`
	Victim string `json:"v,omitempty"`
	Text   string `json:"tx,omitempty"`
	Self   bool   `json:"self,omitempty"`
}

type playerEntity struct {
	id           string
	name         string
	isBot        bool
	team         int // -1 = FFA, 0 = Blue, 1 = Red
	colorIdx     int
	hatIdx       int
	bombSkin     string
	fireSkin     string
	bossDmg      int
	x            float64 // tile space [0..15]
	y            float64
	faceX        float64
	faceY        float64
	dirX         float64
	dirY         float64
	bombQueued   bool
	bombBufferT  float64
	throwQueued  bool
	needleQueued bool
	mount        string // "", "turtle", "ufo", "owl"
	alive        bool
	trappedT     float64 // >0 when trapped inside a Boom Online water bubble!
	trappedBy    string
	needles      int     // 📌 self-rescue needles (press Q!)
	portalCD     float64 // cooldown between teleports
	boostT       float64 // temporary boost pad speed
	inBush       bool
	maxBombs     int
	fireRange    int
	speedLevel   int
	canKick      bool
	canThrow     bool
	hasShield    bool
	pierceBomb   bool
	invulnT      float64
	lastPickup   string
	pickupPopT   float64
	kos          int
	emote        string
	emoteTimer   float64
	elimOrder    int
	elimTime     float64
	botThinkT    float64
	botGoalX     int
	botGoalY     int
	botBombCD    float64
}

type PlayerState struct {
	ID          string  `json:"i"`
	Name        string  `json:"n"`
	Team        int     `json:"tm"` // -1 = FFA, 0 = Blue, 1 = Red
	X           int     `json:"x"`  // tile coord * 100
	Y           int     `json:"y"`
	FX          float64 `json:"fx"`
	FY          float64 `json:"fy"`
	Alive       bool    `json:"a"`
	Trapped     float64 `json:"tr,omitempty"` // >0 = inside water bubble!
	Needles     int     `json:"nd,omitempty"`
	InBush      bool    `json:"bu,omitempty"`
	Color       int     `json:"c"`
	Hat         int     `json:"ht"`
	MaxBombs    int     `json:"mb"`
	ActiveBombs int     `json:"ab,omitempty"`
	Fire        int     `json:"fr"`
	SpeedLv     int     `json:"sp"`
	CanKick     bool    `json:"kk,omitempty"`
	CanThrow    bool    `json:"th,omitempty"`
	Shield      bool    `json:"sh,omitempty"`
	Pierce      bool    `json:"pr,omitempty"`
	Mount       string  `json:"mt,omitempty"`
	Invuln      bool    `json:"iv,omitempty"`
	PickMsg     string  `json:"pm,omitempty"`
	KO          int     `json:"ko,omitempty"`
	Emote       string  `json:"em,omitempty"`
	Wins        int     `json:"w,omitempty"`
	Streak      int     `json:"st,omitempty"`
	Champion    bool    `json:"ch,omitempty"`
}

type BombState struct {
	ID     int     `json:"id"`
	X      int     `json:"x"` // tile coord * 100
	Y      int     `json:"y"`
	Z      int     `json:"z,omitempty"` // height * 100 when thrown over walls!
	Fuse   float64 `json:"f"`
	Pierce bool    `json:"pr,omitempty"`
	Skin   string  `json:"sk,omitempty"`
}

type ItemState struct {
	ID   int    `json:"id"`
	X    int    `json:"x"`
	Y    int    `json:"y"`
	Type string `json:"t"`
}

type TopEntry struct {
	Rank   int    `json:"r"`
	ID     string `json:"i"`
	Name   string `json:"n"`
	Color  int    `json:"c"`
	Alive  bool   `json:"a"`
	KO     int    `json:"ko"`
	Wins   int    `json:"w"`
	Streak int    `json:"st"`
}

type GameState struct {
	GridSize     int             `json:"gs"`
	Mode         string          `json:"mode"` // "solo" or "team"
	MapID        string          `json:"mapId"`
	MapName      string          `json:"mapName"`
	SuddenDeath  bool            `json:"sd"`
	SuddenIn     float64         `json:"sdIn"`
	Grid         TileGrid        `json:"grid"`
	Features     []MapFeature    `json:"feat,omitempty"`
	Players      []PlayerState   `json:"players"`
	Boss         *BossState      `json:"boss,omitempty"`
	Bombs        []BombState     `json:"bombs"`
	Fires        []int           `json:"fires"`
	FireSkins    []FireState     `json:"fsk,omitempty"`
	Dangers      []int           `json:"dangers,omitempty"`
	Items        []ItemState     `json:"items"`
	KillFeed     []KillFeedEntry `json:"kf,omitempty"`
	TimeLeft     float64         `json:"t"`
	BlueAlive    int             `json:"ba,omitempty"`
	RedAlive     int             `json:"ra,omitempty"`
	WinnerTeam   int             `json:"wt"` // -1 = none/solo, 0 = Blue, 1 = Red
	PlaceSeq     int             `json:"pl"`
	BoomSeq      int             `json:"bm"`
	PickupSeq    int             `json:"pu"`
	KickSeq      int             `json:"kks"`
	ShieldSeq    int             `json:"shs"`
	ChampionID   string          `json:"champId,omitempty"`
	ChampionName string          `json:"champName,omitempty"`
	Top3         []TopEntry      `json:"top3,omitempty"`
}

type playerMeta struct {
	name     string
	isBot    bool
	colorIdx int
	hatIdx   int
	bombSkin string
	fireSkin string
	hasColor bool
	hasHat   bool
}

type Game struct {
	grid        [GridSize * GridSize]uint8
	fires       [GridSize * GridSize]fireCell
	features    []MapFeature
	featMap     map[int]string
	boss        *bossEntity
	gameMode    string // "solo", "team", or "boss"
	selectedMap string
	activeMap   string
	players     map[string]*playerEntity
	playerOrder []string
	meta        map[string]*playerMeta
	wins        map[string]int
	streaks     map[string]int
	championID  string
	bombs       []*bombEntity
	bombSeq     int
	items       []*itemEntity
	itemSeq     int
	killFeed    []KillFeedEntry
	kfSeq       int
	sdOrder     []int
	sdIndex     int
	sdTimer     float64
	suddenDeath bool
	elapsed     float64
	elimSeq     int
	placeSeq    int
	boomSeq     int
	pickupSeq   int
	kickSeq     int
	shieldSeq   int
	winnerTeam  int
	finished    bool
	top3        []TopEntry
	rng         *rand.Rand
}

var _ games.MiniGame = (*Game)(nil)

func New() *Game {
	g := &Game{
		gameMode:    "solo",
		selectedMap: MapRandom,
		activeMap:   MapClassic,
		winnerTeam:  -1,
		players:     make(map[string]*playerEntity),
		meta:        make(map[string]*playerMeta),
		wins:        make(map[string]int),
		streaks:     make(map[string]int),
		rng:         rand.New(rand.NewSource(time.Now().UnixNano())),
	}
	g.buildSpiralOrder()
	g.buildMap(MapClassic, nil)
	return g
}

func (g *Game) SetMode(mode string) {
	switch mode {
	case "team", "boss":
		g.gameMode = mode
	default:
		g.gameMode = "solo"
	}
}

func (g *Game) buildSpiralOrder() {
	// Clockwise inward spiral for Sudden Death steel blocks (inside the outer wall 1..13)
	g.sdOrder = nil
	top, bottom, left, right := 1, GridSize-2, 1, GridSize-2
	for top <= bottom && left <= right {
		for x := left; x <= right; x++ {
			g.sdOrder = append(g.sdOrder, top*GridSize+x)
		}
		top++
		for y := top; y <= bottom; y++ {
			g.sdOrder = append(g.sdOrder, y*GridSize+right)
		}
		right--
		if top <= bottom {
			for x := right; x >= left; x-- {
				g.sdOrder = append(g.sdOrder, bottom*GridSize+x)
			}
			bottom--
		}
		if left <= right {
			for y := bottom; y >= top; y-- {
				g.sdOrder = append(g.sdOrder, y*GridSize+left)
			}
			left++
		}
	}
}

func (g *Game) SetMap(mapID string) {
	switch mapID {
	case MapRandom, MapClassic, MapFactory, MapJungle, MapIce, MapPirate, MapDesert, MapLego:
		g.selectedMap = mapID
	default:
		g.selectedMap = MapRandom
	}
}

func (g *Game) SetPlayerMeta(id, name string, isBot bool) {
	m, ok := g.meta[id]
	if !ok {
		m = &playerMeta{}
		g.meta[id] = m
	}
	if name != "" {
		m.name = name
	}
	m.isBot = isBot
	if p, exists := g.players[id]; exists {
		if name != "" {
			p.name = name
		}
		p.isBot = isBot
	}
}

func (g *Game) SetPlayerCosmetic(id string, colorIdx, hatIdx int, bombSkin, fireSkin string) {
	m, ok := g.meta[id]
	if !ok {
		m = &playerMeta{}
		g.meta[id] = m
	}
	if colorIdx >= 0 {
		m.colorIdx = colorIdx % MaxPlayers
		m.hasColor = true
	}
	if hatIdx >= 0 {
		m.hatIdx = hatIdx % 6
		m.hasHat = true
	}
	if bombSkin != "" {
		m.bombSkin = bombSkin
		if fireSkin == "" {
			m.fireSkin = bombSkin
		}
	}
	if fireSkin != "" {
		m.fireSkin = fireSkin
	}
	if p, exists := g.players[id]; exists {
		if m.hasColor {
			p.colorIdx = m.colorIdx
		}
		if m.hasHat {
			p.hatIdx = m.hatIdx
		}
		if m.bombSkin != "" {
			p.bombSkin = m.bombSkin
		}
		if m.fireSkin != "" {
			p.fireSkin = m.fireSkin
		}
	}
}

func (g *Game) chooseMapID() string {
	if g.selectedMap != MapRandom && g.selectedMap != "" {
		return g.selectedMap
	}
	pool := []string{MapClassic, MapFactory, MapJungle, MapIce, MapPirate, MapDesert, MapLego}
	return pool[g.rng.Intn(len(pool))]
}

// 16 well-distributed spawn cells on a spacious 19x19 Bomberman grid (always on odd coords)
var spawnCoords = [][2]int{
	{1, 1}, {17, 17}, {17, 1}, {1, 17},
	{9, 1}, {9, 17}, {1, 9}, {17, 9},
	{5, 5}, {13, 13}, {13, 5}, {5, 13},
	{5, 1}, {13, 17}, {13, 1}, {5, 17},
}

func (g *Game) buildMap(mapID string, spawns [][2]int) {
	g.activeMap = mapID
	g.features = nil
	g.featMap = make(map[int]string)
	for i := range g.grid {
		g.grid[i] = TileFloor
		g.fires[i] = fireCell{}
	}

	mid := GridSize / 2 // 9 on 19x19
	addFeat := func(x, y int, kind string) {
		idx := y*GridSize + x
		g.featMap[idx] = kind
		g.features = append(g.features, MapFeature{X: x, Y: y, Kind: kind})
	}
	// Helper: place tile with 4-way mirror symmetry for crisp architectural blueprints!
	setSym := func(x, y int, tile uint8) {
		pts := [][2]int{
			{x, y},
			{GridSize - 1 - x, y},
			{x, GridSize - 1 - y},
			{GridSize - 1 - x, GridSize - 1 - y},
		}
		for _, p := range pts {
			if p[0] > 0 && p[0] < GridSize-1 && p[1] > 0 && p[1] < GridSize-1 {
				g.grid[p[1]*GridSize+p[0]] = tile
			}
		}
	}

	// 1. Outer perimeter walls
	for y := 0; y < GridSize; y++ {
		for x := 0; x < GridSize; x++ {
			if x == 0 || y == 0 || x == GridSize-1 || y == GridSize-1 {
				g.grid[y*GridSize+x] = TileWall
			}
		}
	}

	// 2. Handcrafted Architectural Blueprint per Map (distinct concept, zero random clutter!)
	switch mapID {
	case MapClassic:
		// 🌀 CONCEPT: 4 Quadrant Mini-Castles separated by a grand cross-plaza + 4 Corner Portals!
		// Neat castle walls framing each quadrant (with doorways)
		for _, p := range [][2]int{
			{2, 2}, {4, 2}, {6, 2}, {2, 4}, {2, 6},
			{6, 4}, {4, 6}, {6, 6},
			{8, 8},
		} {
			setSym(p[0], p[1], TileWall)
		}
		// Ordered wooden supply crates lining the castle courtyards
		for _, p := range [][2]int{
			{3, 2}, {5, 2}, {2, 3}, {2, 5},
			{4, 3}, {5, 4}, {3, 5}, {4, 5}, {5, 5},
			{7, 3}, {7, 5}, {3, 7}, {5, 7}, {7, 7},
			{8, 5}, {5, 8}, {7, 8}, {8, 7},
		} {
			setSym(p[0], p[1], TileCrate)
		}
		addFeat(3, 3, "portalA")
		addFeat(15, 15, "portalA")
		addFeat(15, 3, "portalB")
		addFeat(3, 15, "portalB")

	case MapFactory:
		// 🏭 CONCEPT: Industrial Assembly Line Loop around a central Machinery Core + outer Container Rows!
		// Inner machinery core pillars
		for _, p := range [][2]int{{6, 6}, {8, 6}, {6, 8}} {
			setSym(p[0], p[1], TileWall)
		}
		// Outer factory support columns
		for _, p := range [][2]int{{2, 2}, {6, 2}, {2, 6}} {
			setSym(p[0], p[1], TileWall)
		}
		// Neat straight warehouse container rows outside & inside the conveyor loop
		for _, p := range [][2]int{
			{3, 2}, {4, 2}, {5, 2}, {7, 2}, {8, 2},
			{2, 3}, {2, 4}, {2, 5}, {2, 7}, {2, 8},
			{7, 6}, {6, 7}, {7, 7}, {8, 7}, {7, 8}, {8, 8},
		} {
			setSym(p[0], p[1], TileCrate)
		}
		// Clockwise Conveyor Belt Ring on square [4..14]
		for x := 4; x < 14; x++ {
			addFeat(x, 4, "convR")
		}
		for y := 4; y < 14; y++ {
			addFeat(14, y, "convD")
		}
		for x := 14; x > 4; x-- {
			addFeat(x, 14, "convL")
		}
		for y := 14; y > 4; y-- {
			addFeat(4, y, "convU")
		}

	case MapJungle:
		// 🌿 CONCEPT: 4 Dense Ambush Groves (Bush clusters) + Diagonal Forest Clearing & Ancient Shrine!
		for _, p := range [][2]int{
			{2, 4}, {4, 2}, {4, 4}, {6, 2}, {2, 6},
			{6, 6}, {8, 4}, {4, 8},
		} {
			setSym(p[0], p[1], TileWall)
		}
		for _, p := range [][2]int{
			{3, 2}, {5, 2}, {2, 3}, {2, 5},
			{3, 4}, {4, 3}, {5, 5}, {6, 4}, {4, 6},
			{7, 5}, {5, 7}, {7, 7}, {8, 6}, {6, 8},
			{8, 8}, {9, 7}, {7, 9},
		} {
			setSym(p[0], p[1], TileCrate)
		}
		// 4 cozy 2x2 ambush groves + central shrine bush
		for _, bc := range [][2]int{
			{3, 6}, {3, 7}, {6, 3}, {7, 3},
			{15, 6}, {15, 7}, {11, 3}, {12, 3},
			{3, 11}, {3, 12}, {6, 15}, {7, 15},
			{15, 11}, {15, 12}, {11, 15}, {12, 15},
			{9, 9}, {9, 8}, {9, 10}, {8, 9}, {10, 9},
		} {
			addFeat(bc[0], bc[1], "bush")
		}

	case MapIce:
		// ❄️ CONCEPT: Wide Open Central Diamond Ice Rink + 4 Cozy Snow Villages in the 4 Corners!
		// 4 corner snow villages (houses & pines clustered neatly in corners)
		for _, p := range [][2]int{
			{2, 2}, {4, 2}, {2, 4}, {4, 4}, {6, 2}, {2, 6},
		} {
			setSym(p[0], p[1], TileWall)
		}
		// Snow crates & ice blocks forming the diamond rim around the central rink
		for _, p := range [][2]int{
			{3, 2}, {5, 2}, {2, 3}, {2, 5}, {3, 4}, {4, 3},
			{5, 4}, {4, 5}, {6, 4}, {4, 6},
			{6, 6}, {7, 5}, {5, 7}, {8, 4}, {4, 8},
		} {
			setSym(p[0], p[1], TileCrate)
		}
		// 4 Turbo Boost Pads at the 4 tips of the open central ice diamond!
		addFeat(9, 5, "boost")
		addFeat(9, 13, "boost")
		addFeat(5, 9, "boost")
		addFeat(13, 9, "boost")

	case MapPirate:
		// 🏴‍☠️ CONCEPT: Pirate Ship Deck — Central Cargo Hold packed with Anchor/Stripe crates + Twin Deck Conveyors!
		// Ship masts, capstans & rum barrels framing the deck
		for _, p := range [][2]int{
			{2, 3}, {6, 3}, {4, 4}, {8, 4}, {2, 7}, {6, 8},
		} {
			setSym(p[0], p[1], TileWall)
		}
		// Dense rectangular Central Cargo Hold (rows 7..11, cols 4..14) + neatly stacked side cargo
		for x := 4; x <= mid; x++ {
			setSym(x, 7, TileCrate)
			if x != 6 {
				setSym(x, 8, TileCrate)
			}
			setSym(x, 9, TileCrate)
		}
		for _, p := range [][2]int{
			{3, 2}, {4, 2}, {5, 2}, {7, 2}, {8, 2},
			{3, 4}, {5, 4}, {7, 4},
		} {
			setSym(p[0], p[1], TileCrate)
		}
		// Twin opposing deck conveyors on rows 6 and 12 + deck hatch portals
		for x := 4; x <= 14; x++ {
			addFeat(x, 6, "convR")
			addFeat(x, 12, "convL")
		}
		addFeat(3, 9, "portalA")
		addFeat(15, 9, "portalA")

	case MapDesert:
		// 🏜️ CONCEPT: Concentric Pyramid Temple — Outer Courtyard -> Inner Temple Walls -> 4-Torch Central Sanctum!
		// Inner temple walls with 4 cardinal gates + 4 torch pedestals at sanctum corners
		for _, p := range [][2]int{
			{2, 2}, {6, 2}, {2, 6},
			{4, 4}, {6, 4}, {4, 6},
			{7, 7},
		} {
			setSym(p[0], p[1], TileWall)
		}
		// Sandstone swirl blocks & ceramic vases sealing the temple rings
		for _, p := range [][2]int{
			{3, 2}, {4, 2}, {5, 2}, {7, 2}, {8, 2},
			{2, 3}, {2, 4}, {2, 5}, {2, 7}, {2, 8},
			{5, 4}, {4, 5}, {7, 4}, {4, 7},
			{6, 6}, {7, 6}, {6, 7}, {8, 6}, {6, 8},
		} {
			setSym(p[0], p[1], TileCrate)
		}
		addFeat(9, 3, "boost")
		addFeat(9, 15, "boost")
		addFeat(3, 9, "boost")
		addFeat(15, 9, "boost")
		for _, bc := range [][2]int{{5, 9}, {13, 9}, {9, 5}, {9, 13}} {
			addFeat(bc[0], bc[1], "bush")
		}

	case MapLego:
		// 🧱 CONCEPT: Lego City Blocks — 4 Crisp Rectangular City Blocks framed by Wide Cross-Town Roads!
		// Outer avenue (x=1, y=1) and Central Grand Crossroad (x=9, y=9) stay 100% open roads!
		// Inside each quadrant [2..8]x[2..8], build 2 crisp rectangular Lego blocks with a cross-street at 5!
		for _, p := range [][2]int{
			{3, 3}, {7, 3}, {3, 7}, {7, 7},
			{4, 4}, {6, 6},
		} {
			setSym(p[0], p[1], TileWall)
		}
		// Crisp yellow Lego brick borders around each city block
		for _, p := range [][2]int{
			{2, 2}, {3, 2}, {4, 2}, {2, 3}, {4, 3}, {2, 4}, {3, 4},
			{6, 2}, {7, 2}, {8, 2}, {6, 3}, {8, 3}, {7, 4}, {8, 4},
			{2, 6}, {3, 6}, {4, 7}, {2, 7}, {2, 8}, {3, 8}, {4, 8},
			{7, 6}, {8, 6}, {6, 7}, {8, 7}, {6, 8}, {7, 8}, {8, 8},
		} {
			setSym(p[0], p[1], TileCrate)
		}
		addFeat(5, 5, "portalA")
		addFeat(13, 13, "portalA")
		addFeat(13, 5, "portalB")
		addFeat(5, 13, "portalB")
		addFeat(9, 5, "boost")
		addFeat(9, 13, "boost")
	}

	// Ensure safe L-zones around spawns, boss arena, and non-bush map features
	safe := make(map[int]bool)
	if g.gameMode == "boss" {
		for by := 7; by <= 11; by++ {
			for bx := 7; bx <= 11; bx++ {
				g.grid[by*GridSize+bx] = TileFloor
				safe[by*GridSize+bx] = true
			}
		}
	}
	for _, f := range g.features {
		if f.Kind != "bush" {
			idx := f.Y*GridSize + f.X
			if g.grid[idx] == TileCrate {
				g.grid[idx] = TileFloor
			}
			safe[idx] = true
		}
	}
	for _, sp := range spawns {
		sx, sy := sp[0], sp[1]
		for dy := -1; dy <= 1; dy++ {
			for dx := -1; dx <= 1; dx++ {
				if dx != 0 && dy != 0 {
					continue
				}
				nx, ny := sx+dx, sy+dy
				if nx > 0 && nx < GridSize-1 && ny > 0 && ny < GridSize-1 {
					idx := ny*GridSize + nx
					if g.grid[idx] == TileCrate {
						g.grid[idx] = TileFloor
					}
					safe[idx] = true
				}
			}
		}
	}
}

func (g *Game) Init(playerIDs []string) {
	total := len(playerIDs)
	spawns := make([][2]int, 0, total)
	order := g.rng.Perm(len(spawnCoords))
	for i := 0; i < total; i++ {
		spawns = append(spawns, spawnCoords[order[i%len(spawnCoords)]])
	}

	g.buildMap(g.chooseMapID(), spawns)
	g.players = make(map[string]*playerEntity, total)
	g.playerOrder = make([]string, 0, total)
	g.bombs = nil
	g.items = nil
	g.killFeed = nil
	g.elapsed = 0
	g.suddenDeath = false
	g.sdIndex = 0
	g.sdTimer = SDBlockInterval
	g.elimSeq = 0
	g.placeSeq = 0
	g.boomSeq = 0
	g.pickupSeq = 0
	g.kickSeq = 0
	g.shieldSeq = 0
	g.winnerTeam = -1
	g.finished = false
	g.top3 = nil
	if g.gameMode == "boss" {
		maxHP := 450 + total*35
		center := float64(GridSize) / 2.0
		g.boss = &bossEntity{
			alive: true, x: center, y: center, hp: maxHP, maxHP: maxHP,
			attackCD: 3.5, moveCD: 1.5, goalX: center, goalY: center,
		}
	} else {
		g.boss = nil
	}

	blueCnt, redCnt := 0, 0
	for idx, id := range playerIDs {
		sp := spawns[idx]
		if g.gameMode == "boss" && sp[0] >= 5 && sp[0] <= 9 && sp[1] >= 5 && sp[1] <= 9 {
			sp = spawnCoords[idx%8] // Keep players on outer ring in Boss Raid
		}
		m := g.meta[id]
		name := fmt.Sprintf("P%d", idx+1)
		isBot := false
		colorIdx := idx % MaxPlayers
		hatIdx := idx % 4
		bombSkin, fireSkin := "water", "water"
		if m != nil {
			if m.name != "" {
				name = m.name
			}
			isBot = m.isBot
			if m.hasColor {
				colorIdx = m.colorIdx
			}
			if m.hasHat {
				hatIdx = m.hatIdx
			}
			if m.bombSkin != "" {
				bombSkin = m.bombSkin
				fireSkin = m.bombSkin
			}
			if m.fireSkin != "" {
				fireSkin = m.fireSkin
			}
		}
		if isBot && (m == nil || m.bombSkin == "") {
			botElements := []string{"water", "fire", "ice", "lightning"}
			el := botElements[idx%len(botElements)]
			bombSkin = el
			fireSkin = el
		}
		team := -1
		if g.gameMode == "boss" {
			team = 0 // Everyone co-op on Blue team vs Boss!
		} else if g.gameMode == "team" {
			if !isBot {
				team = 0
				blueCnt++
			} else if blueCnt <= redCnt {
				team = 0
				blueCnt++
			} else {
				team = 1
				redCnt++
			}
		}

		g.players[id] = &playerEntity{
			id:         id,
			name:       name,
			isBot:      isBot,
			team:       team,
			colorIdx:   colorIdx,
			hatIdx:     hatIdx,
			bombSkin:   bombSkin,
			fireSkin:   fireSkin,
			x:          float64(sp[0]) + 0.5,
			y:          float64(sp[1]) + 0.5,
			faceX:      0,
			faceY:      1,
			alive:      true,
			needles:    1, // Start with 1 📌 Needle so players can experience Boom Online self-rescue right away!
			maxBombs:   1,
			fireRange:  2,
			speedLevel: 1,
			botGoalX:   sp[0],
			botGoalY:   sp[1],
			botBombCD:  1.0 + g.rng.Float64()*1.5,
		}
		g.playerOrder = append(g.playerOrder, id)
	}
}

func (g *Game) HandleInput(input games.PlayerInput) {
	p, ok := g.players[input.PlayerID]
	if !ok || !p.alive {
		return
	}
	if strings.HasPrefix(input.Action, "emote:") {
		key := strings.TrimPrefix(input.Action, "emote:")
		if emoji, exists := emoteMap[key]; exists {
			p.emote = emoji
			p.emoteTimer = EmoteDuration
		}
		return
	}
	p.dirX = clamp(input.DirX, -1, 1)
	p.dirY = clamp(input.DirY, -1, 1)
	if input.Action == "attack" || input.Action == "bomb" {
		p.bombQueued = true
	} else if input.Action == "throw" || input.Action == "skill" || input.Action == "dash" {
		p.throwQueued = true
	} else if input.Action == "needle" {
		p.needleQueued = true
	}
}

func (g *Game) Update(dt float64) bool {
	if g.finished {
		return true
	}

	g.elapsed += dt
	if !g.suddenDeath && g.elapsed >= SuddenDeathAt {
		g.suddenDeath = true
	}

	g.updateFires(dt)
	g.updateBombs(dt)
	g.updateBots(dt)
	g.updatePlayers(dt)
	g.updateItems()
	if g.boss != nil && g.boss.alive {
		g.updateBoss(dt)
	}
	if g.suddenDeath && g.gameMode != "boss" {
		g.updateSuddenDeath(dt)
	}
	g.checkFireEliminations()

	aliveCount, blueAlive, redAlive := 0, 0, 0
	for _, id := range g.playerOrder {
		p := g.players[id]
		if p.alive {
			aliveCount++
			if p.team == 0 {
				blueAlive++
			} else if p.team == 1 {
				redAlive++
			}
		}
	}

	total := len(g.playerOrder)
	var roundDone bool
	if g.gameMode == "boss" {
		if g.boss != nil && !g.boss.alive {
			g.winnerTeam = 0 // Heroes beat Boss!
			roundDone = true
		} else if aliveCount == 0 || g.elapsed >= MaxRoundSeconds {
			g.winnerTeam = 1 // Boss wins!
			roundDone = true
		}
	} else if g.gameMode == "team" && total >= 2 {
		roundDone = g.elapsed >= MaxRoundSeconds || blueAlive == 0 || redAlive == 0
		if roundDone {
			if blueAlive > redAlive {
				g.winnerTeam = 0
			} else if redAlive > blueAlive {
				g.winnerTeam = 1
			} else {
				g.winnerTeam = -1
			}
		}
	} else {
		roundDone = g.elapsed >= MaxRoundSeconds ||
			(total >= 2 && aliveCount <= 1) ||
			(total == 1 && aliveCount == 0)
	}

	if roundDone {
		g.finished = true
		g.top3 = g.computeTop3AndUpdateStreaks()
		return true
	}
	return false
}

func (g *Game) updateFires(dt float64) {
	for i := range g.fires {
		if g.fires[i].timer > 0 {
			g.fires[i].timer -= dt
			if g.fires[i].timer <= 0 {
				g.fires[i] = fireCell{}
			}
		}
	}
}

func (g *Game) updateBombs(dt float64) {
	// Move airborne thrown bombs & kicked bombs + tick fuses
	for i := 0; i < len(g.bombs); i++ {
		b := g.bombs[i]
		b.fuse -= dt

		if b.airT > 0 {
			b.airT -= dt
			prog := 1.0 - math.Max(0, b.airT)/math.Max(0.01, b.airDur)
			b.x = b.airStartX + (b.airEndX-b.airStartX)*prog
			b.y = b.airStartY + (b.airEndY-b.airStartY)*prog
			if b.airT <= 0 {
				b.airT = 0
				b.x, b.y = b.airEndX, b.airEndY
			}
			continue
		}

		if b.portalCD > 0 {
			b.portalCD -= dt
		}

		// Update passableBy: once player leaves the bomb tile, it becomes solid for them
		bgx, bgy := int(math.Floor(b.x)), int(math.Floor(b.y))
		for pid := range b.passableBy {
			p, ok := g.players[pid]
			if !ok || !p.alive || math.Abs(p.x-b.x) > 0.85 || math.Abs(p.y-b.y) > 0.85 {
				delete(b.passableBy, pid)
			}
		}

		// Portal teleport for bombs!
		if b.portalCD <= 0 && bgx >= 0 && bgx < GridSize && bgy >= 0 && bgy < GridSize {
			fk := g.featMap[bgy*GridSize+bgx]
			if fk == "portalA" || fk == "portalB" {
				if dx, dy, ok := g.findLinkedPortal(bgx, bgy, fk); ok {
					b.x = float64(dx) + 0.5
					b.y = float64(dy) + 0.5
					b.portalCD = 1.0
					bgx, bgy = dx, dy
				}
			}
		}

		// Conveyor belt automatically carries bombs!
		if b.vx == 0 && b.vy == 0 && bgx >= 0 && bgx < GridSize && bgy >= 0 && bgy < GridSize {
			cvx, cvy := g.conveyorVec(g.featMap[bgy*GridSize+bgx])
			if cvx != 0 || cvy != 0 {
				nx := b.x + cvx*ConveyorSpeed*dt
				ny := b.y + cvy*ConveyorSpeed*dt
				ngx, ngy := int(math.Floor(nx)), int(math.Floor(ny))
				if ngx > 0 && ngx < GridSize-1 && ngy > 0 && ngy < GridSize-1 && g.grid[ngy*GridSize+ngx] == TileFloor {
					b.x, b.y = nx, ny
				}
			}
		}

		// Sliding kicked bomb
		if b.vx != 0 || b.vy != 0 {
			nx := b.x + b.vx*dt
			ny := b.y + b.vy*dt
			ngx, ngy := int(math.Floor(nx)), int(math.Floor(ny))
			blocked := ngx < 0 || ngx >= GridSize || ngy < 0 || ngy >= GridSize || g.grid[ngy*GridSize+ngx] != TileFloor
			if !blocked {
				for _, ob := range g.bombs {
					if ob.id != b.id && int(math.Floor(ob.x)) == ngx && int(math.Floor(ob.y)) == ngy {
						blocked = true
						break
					}
				}
			}
			if !blocked {
				for _, pid := range g.playerOrder {
					p := g.players[pid]
					if p.alive && !b.passableBy[pid] && math.Hypot(p.x-nx, p.y-ny) < 0.65 {
						blocked = true
						break
					}
				}
			}
			if blocked {
				b.x = float64(bgx) + 0.5
				b.y = float64(bgy) + 0.5
				b.vx, b.vy = 0, 0
			} else {
				b.x, b.y = nx, ny
			}
		}
	}

	// Detonate expired bombs (supports chain reactions!)
	for {
		detIdx := -1
		for i, b := range g.bombs {
			if b.fuse <= 0 {
				detIdx = i
				break
			}
		}
		if detIdx < 0 {
			break
		}
		b := g.bombs[detIdx]
		g.bombs = append(g.bombs[:detIdx], g.bombs[detIdx+1:]...)
		g.detonateBomb(b)
	}
}

func (g *Game) detonateBomb(b *bombEntity) {
	g.boomSeq++
	cx, cy := int(math.Floor(b.x)), int(math.Floor(b.y))
	g.igniteTile(cx, cy, b.ownerID, b.ownerTeam, b.fireSkin, b.isBossBomb)

	dirs := [4][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}
	bossHit := false
	checkBossHit := func(gx, gy int) {
		if bossHit || b.isBossBomb || g.boss == nil || !g.boss.alive {
			return
		}
		if math.Hypot((float64(gx)+0.5)-g.boss.x, (float64(gy)+0.5)-g.boss.y) < 1.55 {
			bossHit = true
			dmg := 35
			if b.pierce {
				dmg = 55
			}
			g.boss.hp -= dmg
			g.boss.hitFlash = 0.22
			if owner, ok := g.players[b.ownerID]; ok {
				owner.bossDmg += dmg
				owner.kos += dmg // Display boss damage in KO/Score
			}
			if g.boss.hp <= g.boss.maxHP/2 && !g.boss.enraged {
				g.boss.enraged = true
				g.kfSeq++
				g.pushKillFeed(KillFeedEntry{ID: g.kfSeq, Text: "🔥 VUA RỒNG NỔI GIẬN (ENRAGE)!"})
			}
			if g.boss.hp <= 0 {
				g.boss.hp = 0
				g.boss.alive = false
				g.kfSeq++
				g.pushKillFeed(KillFeedEntry{ID: g.kfSeq, Text: "🏆 ĐÃ HẠ GỤC VUA RỒNG KHỔNG LỒ!"})
			}
		}
	}
	checkBossHit(cx, cy)

	for _, d := range dirs {
		for step := 1; step <= b.fireRange; step++ {
			nx, ny := cx+d[0]*step, cy+d[1]*step
			if nx < 0 || nx >= GridSize || ny < 0 || ny >= GridSize {
				break
			}
			t := g.grid[ny*GridSize+nx]
			if t == TileWall || t == TileSudden {
				break
			}
			g.igniteTile(nx, ny, b.ownerID, b.ownerTeam, b.fireSkin, b.isBossBomb)
			checkBossHit(nx, ny)
			if t == TileCrate {
				g.grid[ny*GridSize+nx] = TileFloor
				g.maybeSpawnItem(nx, ny)
				if !b.pierce {
					break
				}
			}
		}
	}
}

func (g *Game) updateBoss(dt float64) {
	b := g.boss
	if b.hitFlash > 0 {
		b.hitFlash = math.Max(0, b.hitFlash-dt)
	}
	// Smoothly roam central arena toward nearest alive player
	b.moveCD -= dt
	if b.moveCD <= 0 {
		b.moveCD = 1.6
		var target *playerEntity
		bestD := 999.0
		for _, id := range g.playerOrder {
			p := g.players[id]
			if p.alive && p.trappedT <= 0 {
				d := math.Hypot(p.x-b.x, p.y-b.y)
				if d < bestD {
					bestD = d
					target = p
				}
			}
		}
		if target != nil {
			b.goalX = clamp(target.x, 3.5, 11.5)
			b.goalY = clamp(target.y, 3.5, 11.5)
		}
	}
	dx, dy := b.goalX-b.x, b.goalY-b.y
	dist := math.Hypot(dx, dy)
	spd := 1.75
	if b.enraged {
		spd = 2.65
	}
	if dist > 0.25 {
		b.x += (dx / dist) * spd * dt
		b.y += (dy / dist) * spd * dt
	}

	// Boss contact traps players in bubble!
	for _, id := range g.playerOrder {
		p := g.players[id]
		if p.alive && p.invulnT <= 0 && p.trappedT <= 0 && math.Hypot(p.x-b.x, p.y-b.y) < 1.15 {
			p.trappedT = BubbleDuration
			p.trappedBy = "BOSS"
			p.lastPickup = "🦖 BỊ BOSS HÚC BỌC NƯỚC!"
			p.pickupPopT = 1.8
		}
	}

	// Boss attacks: Meteor Bomb Rain & Giant Cross Bomb!
	b.attackCD -= dt
	if b.attackCD <= 0 {
		if b.enraged {
			b.attackCD = 2.6
		} else {
			b.attackCD = 3.8
		}
		count := 4
		if b.enraged {
			count = 6
		}
		// Drop meteor bombs around the arena!
		for i := 0; i < count; i++ {
			rx := 1 + g.rng.Intn(GridSize-2)
			ry := 1 + g.rng.Intn(GridSize-2)
			if g.grid[ry*GridSize+rx] == TileFloor {
				g.bombSeq++
				g.bombs = append(g.bombs, &bombEntity{
					id: g.bombSeq, ownerID: "BOSS", ownerTeam: 1,
					skin: "boss", fireSkin: "boss",
					x: float64(rx) + 0.5, y: float64(ry) + 0.5,
					fuse: 1.9, fireRange: 3, isBossBomb: true,
					passableBy: make(map[string]bool),
				})
			}
		}
		g.placeSeq++
	}
}

func (g *Game) igniteTile(gx, gy int, ownerID string, ownerTeam int, fireSkin string, isBoss bool) {
	if gx < 0 || gx >= GridSize || gy < 0 || gy >= GridSize {
		return
	}
	idx := gy*GridSize + gx
	g.fires[idx] = fireCell{ownerID: ownerID, ownerTeam: ownerTeam, fireSkin: fireSkin, isBoss: isBoss, timer: FireDuration}

	// Chain-detonate other bombs!
	for _, b := range g.bombs {
		if b.airT <= 0 && int(math.Floor(b.x)) == gx && int(math.Floor(b.y)) == gy && b.fuse > 0.05 {
			b.fuse = 0.01 // Chain reaction!
		}
	}
}

type HumanResult struct {
	ID     string
	Name   string
	PetIdx int
	KO     int
	Won    bool
}

func (g *Game) ActiveMapName() string {
	if name, ok := mapNames[g.activeMap]; ok {
		return name
	}
	return mapNames[MapClassic]
}

func (g *Game) SelectedMapID() string {
	if g.selectedMap == "" {
		return MapRandom
	}
	return g.selectedMap
}

func (g *Game) ActiveMode() string {
	return g.gameMode
}

func (g *Game) HumanResults() []HumanResult {
	out := make([]HumanResult, 0)
	for _, id := range g.playerOrder {
		p := g.players[id]
		if p == nil || p.isBot {
			continue
		}
		won := false
		if g.gameMode == "team" || g.gameMode == "boss" {
			won = g.winnerTeam >= 0 && p.team == g.winnerTeam
		} else {
			won = p.alive
		}
		out = append(out, HumanResult{
			ID:     p.id,
			Name:   p.name,
			PetIdx: p.colorIdx,
			KO:     p.kos,
			Won:    won,
		})
	}
	return out
}

// UpdateLobbyHub lets players walk around, wave & quick-chat freely in the 3D Social Hub!
func (g *Game) UpdateLobbyHub(dt float64) {
	for _, id := range g.playerOrder {
		p := g.players[id]
		if p == nil || !p.alive || p.isBot {
			continue
		}
		if p.emoteTimer > 0 {
			p.emoteTimer = math.Max(0, p.emoteTimer-dt)
			if p.emoteTimer <= 0 {
				p.emote = ""
			}
		}
		p.bombQueued = false
		p.throwQueued = false
		p.needleQueued = false
		mx, my := p.dirX, p.dirY
		mag := math.Hypot(mx, my)
		if mag > 0.01 {
			mx /= mag
			my /= mag
			p.faceX = mx
			p.faceY = my
			g.moveWithCornerSlide(p, mx*BaseMoveSpeed*dt, my*BaseMoveSpeed*dt)
		}
	}
}

func (g *Game) maybeSpawnItem(gx, gy int) {
	dropRate := 0.44
	if g.activeMap == MapIce {
		dropRate = 0.56
	}
	if g.rng.Float64() > dropRate {
		return
	}
	kinds := []string{
		ItemBomb, ItemFire, ItemSpeed, ItemKick, ItemShield, ItemThrow, ItemPierce, ItemNeedle,
		ItemMountTurtle, ItemMountUFO, ItemMountOwl,
	}
	weights := []float64{
		0.19, 0.19, 0.13, 0.09, 0.07, 0.08, 0.06, 0.08,
		0.04, 0.035, 0.035,
	}
	r := g.rng.Float64()
	chosen := ItemBomb
	acc := 0.0
	for i, w := range weights {
		acc += w
		if r <= acc {
			chosen = kinds[i]
			break
		}
	}
	g.itemSeq++
	g.items = append(g.items, &itemEntity{id: g.itemSeq, gx: gx, gy: gy, kind: chosen})
}

func (g *Game) throwBomb(p *playerEntity) {
	if !p.canThrow {
		return
	}
	// Find a bomb at player's feet or 1 tile ahead
	gx, gy := int(math.Floor(p.x)), int(math.Floor(p.y))
	fdx, fdy := 0, 0
	if math.Abs(p.faceX) >= math.Abs(p.faceY) {
		if p.faceX >= 0 {
			fdx = 1
		} else {
			fdx = -1
		}
	} else {
		if p.faceY >= 0 {
			fdy = 1
		} else {
			fdy = -1
		}
	}
	var target *bombEntity
	for _, b := range g.bombs {
		if b.airT > 0 {
			continue
		}
		bx, by := int(math.Floor(b.x)), int(math.Floor(b.y))
		if (bx == gx && by == gy) || (bx == gx+fdx && by == gy+fdy) {
			target = b
			break
		}
	}
	if target == nil {
		return
	}
	// Throw 3 tiles forward over walls! Find nearest valid floor landing spot (3, 4, or 2 tiles)
	bx, by := int(math.Floor(target.x)), int(math.Floor(target.y))
	landX, landY := -1, -1
	for _, dist := range []int{3, 4, 2} {
		tx, ty := bx+fdx*dist, by+fdy*dist
		if tx > 0 && tx < GridSize-1 && ty > 0 && ty < GridSize-1 && g.grid[ty*GridSize+tx] == TileFloor {
			landX, landY = tx, ty
			break
		}
	}
	if landX < 0 {
		return
	}
	target.vx, target.vy = 0, 0
	target.airStartX, target.airStartY = target.x, target.y
	target.airEndX, target.airEndY = float64(landX)+0.5, float64(landY)+0.5
	target.airDur = 0.42
	target.airT = 0.42
	target.fuse = math.Max(target.fuse, 0.85) // ensure it lands before booming
	g.kickSeq++
}

func (g *Game) placeBomb(p *playerEntity) {
	// Count active bombs owned by player
	owned := 0
	gx, gy := int(math.Floor(p.x)), int(math.Floor(p.y))
	for _, b := range g.bombs {
		if b.ownerID == p.id {
			owned++
		}
		if int(math.Floor(b.x)) == gx && int(math.Floor(b.y)) == gy {
			return // Bomb already on this tile
		}
	}
	if owned >= p.maxBombs || g.grid[gy*GridSize+gx] != TileFloor {
		return
	}

	pass := make(map[string]bool)
	for _, pid := range g.playerOrder {
		pl := g.players[pid]
		if pl.alive && math.Abs(pl.x-(float64(gx)+0.5)) < 0.85 && math.Abs(pl.y-(float64(gy)+0.5)) < 0.85 {
			pass[pid] = true
		}
	}

	g.bombSeq++
	g.placeSeq++
	g.bombs = append(g.bombs, &bombEntity{
		id:         g.bombSeq,
		ownerID:    p.id,
		ownerTeam:  p.team,
		skin:       p.bombSkin,
		fireSkin:   p.fireSkin,
		x:          float64(gx) + 0.5,
		y:          float64(gy) + 0.5,
		fuse:       BombFuseTime,
		fireRange:  p.fireRange,
		pierce:     p.pierceBomb,
		passableBy: pass,
	})
}

func (g *Game) isTileBlockedFor(p *playerEntity, gx, gy int, kickDirX, kickDirY float64) bool {
	if gx < 0 || gx >= GridSize || gy < 0 || gy >= GridSize {
		return true
	}
	t := g.grid[gy*GridSize+gx]
	if t != TileFloor {
		// 🛸 UFO Mount can fly right OVER destructible crates!
		if !(p.mount == "ufo" && t == TileCrate) {
			return true
		}
	}
	for _, b := range g.bombs {
		if int(math.Floor(b.x)) == gx && int(math.Floor(b.y)) == gy {
			if b.passableBy[p.id] {
				return false
			}
			// Kick the bomb if player has KICK ability!
			if p.canKick && b.vx == 0 && b.vy == 0 && (kickDirX != 0 || kickDirY != 0) {
				b.vx = kickDirX * BombSlideSpeed
				b.vy = kickDirY * BombSlideSpeed
				g.kickSeq++
			}
			return true
		}
	}
	return false
}

// moveWithCornerSlide gives buttery-smooth Super Bomberman movement around pillar corners!
func (g *Game) moveWithCornerSlide(p *playerEntity, dx, dy float64) {
	if dx != 0 {
		nx := p.x + dx
		sign := 1.0
		if dx < 0 {
			sign = -1.0
		}
		edgeX := int(math.Floor(nx + sign*PlayerHalfSize))
		topY := int(math.Floor(p.y - PlayerHalfSize))
		botY := int(math.Floor(p.y + PlayerHalfSize))
		topBlk := g.isTileBlockedFor(p, edgeX, topY, sign, 0)
		botBlk := g.isTileBlockedFor(p, edgeX, botY, sign, 0)

		if !topBlk && !botBlk {
			p.x = nx
		} else if topBlk && !botBlk {
			// Pro Corner-Slide: smoothly align toward open lane center (zero overshoot/jitter!)
			targetY := float64(botY) + 0.5
			step := math.Abs(dx) * 1.15
			if p.y+step >= targetY {
				p.y = targetY
			} else {
				p.y += step
			}
		} else if !topBlk && botBlk {
			targetY := float64(topY) + 0.5
			step := math.Abs(dx) * 1.15
			if p.y-step <= targetY {
				p.y = targetY
			} else {
				p.y -= step
			}
		}
	}

	if dy != 0 {
		ny := p.y + dy
		sign := 1.0
		if dy < 0 {
			sign = -1.0
		}
		edgeY := int(math.Floor(ny + sign*PlayerHalfSize))
		leftX := int(math.Floor(p.x - PlayerHalfSize))
		rightX := int(math.Floor(p.x + PlayerHalfSize))
		leftBlk := g.isTileBlockedFor(p, leftX, edgeY, 0, sign)
		rightBlk := g.isTileBlockedFor(p, rightX, edgeY, 0, sign)

		if !leftBlk && !rightBlk {
			p.y = ny
		} else if leftBlk && !rightBlk {
			targetX := float64(rightX) + 0.5
			step := math.Abs(dy) * 1.15
			if p.x+step >= targetX {
				p.x = targetX
			} else {
				p.x += step
			}
		} else if !leftBlk && rightBlk {
			targetX := float64(leftX) + 0.5
			step := math.Abs(dy) * 1.15
			if p.x-step <= targetX {
				p.x = targetX
			} else {
				p.x -= step
			}
		}
	}
}

func (g *Game) updatePlayers(dt float64) {
	for _, id := range g.playerOrder {
		p := g.players[id]
		if !p.alive {
			continue
		}
		if p.emoteTimer > 0 {
			p.emoteTimer = math.Max(0, p.emoteTimer-dt)
			if p.emoteTimer <= 0 {
				p.emote = ""
			}
		}
		if p.invulnT > 0 {
			p.invulnT = math.Max(0, p.invulnT-dt)
		}
		if p.portalCD > 0 {
			p.portalCD = math.Max(0, p.portalCD-dt)
		}
		if p.boostT > 0 {
			p.boostT = math.Max(0, p.boostT-dt)
		}
		if p.pickupPopT > 0 {
			p.pickupPopT = math.Max(0, p.pickupPopT-dt)
			if p.pickupPopT <= 0 {
				p.lastPickup = ""
			}
		}

		// 🫧 Water Bubble Trap State (Boom Online!)
		if p.trappedT > 0 {
			p.bombQueued = false
			p.throwQueued = false
			// Self-rescue with 📌 Needle (press Q)!
			if p.needleQueued && p.needles > 0 {
				p.needleQueued = false
				p.needles--
				p.trappedT = 0
				p.invulnT = 1.6
				p.lastPickup = "📌 KIM CHÍCH TỰ CỨU!"
				p.pickupPopT = 1.6
				g.shieldSeq++
				continue
			}
			p.needleQueued = false
			p.trappedT -= dt
			if p.trappedT <= 0 {
				g.eliminatePlayer(p, p.trappedBy)
				continue
			}
			// Crawl very slowly while inside the water bubble!
			mx, my := p.dirX, p.dirY
			mag := math.Hypot(mx, my)
			if mag > 0.01 {
				g.moveWithCornerSlide(p, (mx/mag)*1.05*dt, (my/mag)*1.05*dt)
			}
			continue
		}
		p.needleQueued = false

		if p.bombQueued {
			p.bombQueued = false
			p.bombBufferT = 0.14 // 140ms Pro Input Buffer!
		}
		if p.bombBufferT > 0 {
			before := len(g.bombs)
			g.placeBomb(p)
			if len(g.bombs) > before {
				p.bombBufferT = 0
			} else {
				p.bombBufferT = math.Max(0, p.bombBufferT-dt)
			}
		}
		if p.throwQueued {
			p.throwQueued = false
			g.throwBomb(p)
		}

		mx, my := p.dirX, p.dirY
		mag := math.Hypot(mx, my)
		if mag > 0.01 {
			mx /= mag
			my /= mag
			p.faceX = mx
			p.faceY = my
		} else {
			mx, my = 0, 0
		}

		spd := math.Min(MaxMoveSpeed, BaseMoveSpeed+float64(p.speedLevel-1)*SpeedPerPickup)
		if p.mount == "turtle" {
			spd = math.Max(3.6, spd-0.4)
		} else if p.mount == "ufo" {
			spd = math.Min(MaxMoveSpeed+0.6, spd+0.8)
		} else if p.mount == "owl" {
			spd = math.Min(MaxMoveSpeed+1.2, spd+1.5)
		}
		if p.boostT > 0 {
			spd *= 1.38
		}
		dx, dy := mx*spd*dt, my*spd*dt

		// Interactive floor features under player!
		gx, gy := int(math.Floor(p.x)), int(math.Floor(p.y))
		p.inBush = false
		if gx >= 0 && gx < GridSize && gy >= 0 && gy < GridSize {
			fk := g.featMap[gy*GridSize+gx]
			switch fk {
			case "portalA", "portalB":
				if p.portalCD <= 0 {
					if tx, ty, ok := g.findLinkedPortal(gx, gy, fk); ok {
						p.x = float64(tx) + 0.5
						p.y = float64(ty) + 0.5
						p.portalCD = 1.3
						g.kickSeq++
					}
				}
			case "convR", "convL", "convU", "convD":
				cvx, cvy := g.conveyorVec(fk)
				dx += cvx * ConveyorSpeed * dt
				dy += cvy * ConveyorSpeed * dt
			case "bush":
				p.inBush = true
			case "boost":
				p.boostT = 2.0
			}
		}
		g.moveWithCornerSlide(p, dx, dy)
	}

	// Check Team Rescue / Enemy Pop for trapped players!
	for _, id := range g.playerOrder {
		victim := g.players[id]
		if !victim.alive || victim.trappedT <= 0 {
			continue
		}
		for _, oid := range g.playerOrder {
			if oid == id {
				continue
			}
			other := g.players[oid]
			if !other.alive || other.trappedT > 0 {
				continue
			}
			if math.Hypot(other.x-victim.x, other.y-victim.y) < 0.72 {
				if (g.gameMode == "team" || g.gameMode == "boss") && other.team == victim.team && victim.team >= 0 {
					// 💚 Teammate rescues!
					victim.trappedT = 0
					victim.invulnT = 1.6
					victim.lastPickup = fmt.Sprintf("💚 %s ĐÃ CỨU BẠN!", other.name)
					victim.pickupPopT = 1.8
					g.shieldSeq++
					g.kfSeq++
					g.pushKillFeed(KillFeedEntry{ID: g.kfSeq, Text: fmt.Sprintf("💚 %s giải cứu %s!", other.name, victim.name)})
				} else {
					// 💥 Enemy pops the bubble!
					g.eliminatePlayer(victim, other.id)
				}
				break
			}
		}
	}
}

func (g *Game) findLinkedPortal(gx, gy int, kind string) (int, int, bool) {
	for _, f := range g.features {
		if f.Kind == kind && (f.X != gx || f.Y != gy) {
			return f.X, f.Y, true
		}
	}
	return gx, gy, false
}

func (g *Game) conveyorVec(kind string) (float64, float64) {
	switch kind {
	case "convR":
		return 1, 0
	case "convL":
		return -1, 0
	case "convU":
		return 0, -1
	case "convD":
		return 0, 1
	default:
		return 0, 0
	}
}

func (g *Game) updateItems() {
	for _, id := range g.playerOrder {
		p := g.players[id]
		if !p.alive {
			continue
		}
		gx, gy := int(math.Floor(p.x)), int(math.Floor(p.y))
		for i := len(g.items) - 1; i >= 0; i-- {
			it := g.items[i]
			if it.gx == gx && it.gy == gy {
				switch it.kind {
				case ItemBomb:
					if p.maxBombs < 6 {
						p.maxBombs++
					}
					p.lastPickup = "+1 BOM 💣"
				case ItemFire:
					if p.fireRange < 7 {
						p.fireRange++
					}
					p.lastPickup = "+1 TẦM LỬA 🔥"
				case ItemSpeed:
					if p.speedLevel < 5 {
						p.speedLevel++
					}
					p.lastPickup = "TĂNG TỐC ⚡"
				case ItemKick:
					p.canKick = true
					p.lastPickup = "🥾 ĐÁ BOM!"
				case ItemShield:
					p.hasShield = true
					p.lastPickup = "🛡️ KHIÊN BẢO HỘ!"
				case ItemThrow:
					p.canThrow = true
					p.lastPickup = "🥊 GĂNG NÉM BOM (E)!"
				case ItemPierce:
					p.pierceBomb = true
					p.lastPickup = "💥 BOM XUYÊN THÙNG!"
				case ItemNeedle:
					if p.needles < 3 {
						p.needles++
					}
					p.lastPickup = "📌 +1 KIM CHÍCH (Q)!"
				case ItemMountTurtle:
					p.mount = "turtle"
					p.lastPickup = "🐢 CƯỠI RÙA GIÁP!"
				case ItemMountUFO:
					p.mount = "ufo"
					p.lastPickup = "🛸 ĐĨA BAY UFO (BAY QUA THÙNG)!"
				case ItemMountOwl:
					p.mount = "owl"
					p.lastPickup = "🦉 CÚ SIÊU TỐC!"
				}
				p.pickupPopT = 1.6
				g.pickupSeq++
				g.items = append(g.items[:i], g.items[i+1:]...)
			}
		}
	}
}

func (g *Game) updateSuddenDeath(dt float64) {
	if g.sdIndex >= len(g.sdOrder)-9 { // leave 3x3 center open
		return
	}
	g.sdTimer -= dt
	if g.sdTimer > 0 {
		return
	}
	g.sdTimer = SDBlockInterval
	idx := g.sdOrder[g.sdIndex]
	g.sdIndex++
	g.grid[idx] = TileSudden
	gx, gy := idx%GridSize, idx/GridSize

	// Crush any player standing on the falling steel block
	for _, pid := range g.playerOrder {
		p := g.players[pid]
		if p.alive && int(math.Floor(p.x)) == gx && int(math.Floor(p.y)) == gy {
			g.eliminatePlayer(p, "")
		}
	}
}

func (g *Game) checkFireEliminations() {
	for _, pid := range g.playerOrder {
		p := g.players[pid]
		if !p.alive || p.invulnT > 0 || p.trappedT > 0 {
			continue
		}
		gx, gy := int(math.Floor(p.x)), int(math.Floor(p.y))
		if gx >= 0 && gx < GridSize && gy >= 0 && gy < GridSize {
			fc := g.fires[gy*GridSize+gx]
			if fc.timer > 0 {
				// No friendly fire in Team or Boss Co-op mode!
				if (g.gameMode == "team" || g.gameMode == "boss") && !fc.isBoss && fc.ownerID != p.id && fc.ownerTeam == p.team && p.team >= 0 {
					continue
				}
				if p.mount != "" {
					// 🐢/🛸/🦉 Mount absorbs 1 blast hit (classic Boom Online dismount)!
					p.mount = ""
					p.invulnT = 1.6
					p.lastPickup = "💥 THÚ CƯỠI ĐỠ ĐÒN!"
					p.pickupPopT = 1.5
					g.shieldSeq++
					continue
				}
				if p.hasShield {
					p.hasShield = false
					p.invulnT = 1.8
					p.lastPickup = "🛡️ KHIÊN CỨU MẠNG!"
					p.pickupPopT = 1.6
					g.shieldSeq++
					continue
				}
				// 🫧 Trap inside Boom Online Water Bubble for 5s instead of instant death!
				p.trappedT = BubbleDuration
				p.trappedBy = fc.ownerID
				if p.needles > 0 {
					p.lastPickup = "🫧 BỊ BỌC NƯỚC! BẤM Q DÙNG KIM!"
				} else {
					p.lastPickup = "🫧 BỊ BỌC NƯỚC! CHỜ ĐỒNG ĐỘI CỨU!"
				}
				p.pickupPopT = 2.0
			}
		}
	}
}

func (g *Game) eliminatePlayer(p *playerEntity, killerID string) {
	p.alive = false
	g.elimSeq++
	p.elimOrder = g.elimSeq
	p.elimTime = g.elapsed

	g.kfSeq++
	if killerID != "" && killerID != p.id {
		if killer, ok := g.players[killerID]; ok {
			killer.kos++
			g.pushKillFeed(KillFeedEntry{ID: g.kfSeq, Killer: killer.name, Victim: p.name})
			return
		}
	}
	g.pushKillFeed(KillFeedEntry{ID: g.kfSeq, Victim: p.name, Self: true})
}

func (g *Game) pushKillFeed(entry KillFeedEntry) {
	g.killFeed = append(g.killFeed, entry)
	if len(g.killFeed) > 4 {
		g.killFeed = g.killFeed[len(g.killFeed)-4:]
	}
}

func (g *Game) computeTop3AndUpdateStreaks() []TopEntry {
	list := make([]*playerEntity, 0, len(g.playerOrder))
	for _, id := range g.playerOrder {
		list = append(list, g.players[id])
	}
	sort.SliceStable(list, func(i, j int) bool {
		if list[i].alive != list[j].alive {
			return list[i].alive
		}
		if list[i].elimOrder != list[j].elimOrder {
			return list[i].elimOrder > list[j].elimOrder
		}
		return list[i].kos > list[j].kos
	})

	if len(list) > 0 && len(g.playerOrder) >= 2 {
		winnerID := list[0].id
		g.wins[winnerID]++
		for id := range g.players {
			if id == winnerID {
				g.streaks[id]++
			} else {
				g.streaks[id] = 0
			}
		}
		g.championID = winnerID
	}

	limit := 3
	if len(list) < limit {
		limit = len(list)
	}
	out := make([]TopEntry, 0, limit)
	for i := 0; i < limit; i++ {
		p := list[i]
		out = append(out, TopEntry{
			Rank:   i + 1,
			ID:     p.id,
			Name:   p.name,
			Color:  p.colorIdx,
			Alive:  p.alive,
			KO:     p.kos,
			Wins:   g.wins[p.id],
			Streak: g.streaks[p.id],
		})
	}
	return out
}

// buildDangerMap marks every tile that is currently burning or in any bomb's blast cross!
func (g *Game) buildDangerMap() [GridSize * GridSize]bool {
	var danger [GridSize * GridSize]bool
	for i := range g.fires {
		if g.fires[i].timer > 0 {
			danger[i] = true
		}
	}
	dirs := [4][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}
	for _, b := range g.bombs {
		bx, by := int(math.Floor(b.x)), int(math.Floor(b.y))
		if bx >= 0 && bx < GridSize && by >= 0 && by < GridSize {
			danger[by*GridSize+bx] = true
		}
		for _, d := range dirs {
			for step := 1; step <= b.fireRange; step++ {
				nx, ny := bx+d[0]*step, by+d[1]*step
				if nx < 0 || nx >= GridSize || ny < 0 || ny >= GridSize {
					break
				}
				t := g.grid[ny*GridSize+nx]
				if t == TileWall || t == TileSudden {
					break
				}
				danger[ny*GridSize+nx] = true
				if t == TileCrate {
					break
				}
			}
		}
	}
	return danger
}

// findNearestSafeTile does a quick BFS from (sx, sy) to escape bomb blasts!
func (g *Game) findNearestSafeTile(p *playerEntity, sx, sy int, danger *[GridSize * GridSize]bool) (int, int, bool) {
	type node struct{ x, y, fx, fy int }
	visited := [GridSize * GridSize]bool{}
	visited[sy*GridSize+sx] = true
	queue := []node{{x: sx, y: sy, fx: sx, fy: sy}}
	dirs := [4][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}

	for len(queue) > 0 {
		cur := queue[0]
		queue = queue[1:]
		if !danger[cur.y*GridSize+cur.x] && (cur.x != sx || cur.y != sy) {
			return cur.fx, cur.fy, true
		}
		for _, d := range dirs {
			nx, ny := cur.x+d[0], cur.y+d[1]
			if nx <= 0 || nx >= GridSize-1 || ny <= 0 || ny >= GridSize-1 {
				continue
			}
			idx := ny*GridSize + nx
			if visited[idx] || g.grid[idx] != TileFloor || g.fires[idx].timer > 0 {
				continue
			}
			hasBomb := false
			for _, b := range g.bombs {
				if int(math.Floor(b.x)) == nx && int(math.Floor(b.y)) == ny && !b.passableBy[p.id] {
					hasBomb = true
					break
				}
			}
			if hasBomb {
				continue
			}
			visited[idx] = true
			fx, fy := cur.fx, cur.fy
			if cur.x == sx && cur.y == sy {
				fx, fy = nx, ny
			}
			queue = append(queue, node{x: nx, y: ny, fx: fx, fy: fy})
		}
	}
	return sx, sy, false
}

func (g *Game) updateBots(dt float64) {
	danger := g.buildDangerMap()
	dirs := [4][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}

	for _, id := range g.playerOrder {
		p := g.players[id]
		if !p.isBot || !p.alive {
			continue
		}
		// Bot uses 📌 Needle to self-rescue if trapped!
		if p.trappedT > 0 {
			if p.needles > 0 && p.trappedT < 3.6 {
				p.needleQueued = true
			}
			continue
		}
		if p.botBombCD > 0 {
			p.botBombCD = math.Max(0, p.botBombCD-dt)
		}

		gx, gy := int(math.Floor(p.x)), int(math.Floor(p.y))
		inDanger := danger[gy*GridSize+gx]

		p.botThinkT -= dt
		reached := math.Hypot(p.x-(float64(p.botGoalX)+0.5), p.y-(float64(p.botGoalY)+0.5)) < 0.22

		if inDanger {
			nx, ny, ok := g.findNearestSafeTile(p, gx, gy, &danger)
			if ok {
				p.botGoalX, p.botGoalY = nx, ny
			}
		} else if p.botThinkT <= 0 || reached {
			p.botThinkT = 0.28 + g.rng.Float64()*0.25

			// Check if adjacent to a crate or rival -> place bomb if we have a safe escape!
			adjTarget := false
			for _, d := range dirs {
				nx, ny := gx+d[0], gy+d[1]
				if nx > 0 && nx < GridSize-1 && ny > 0 && ny < GridSize-1 && g.grid[ny*GridSize+nx] == TileCrate {
					adjTarget = true
					break
				}
			}
			if !adjTarget && g.boss != nil && g.boss.alive && math.Hypot(g.boss.x-p.x, g.boss.y-p.y) < 3.4 {
				adjTarget = true
			}
			if !adjTarget && g.gameMode != "boss" {
				for _, oid := range g.playerOrder {
					if oid == p.id {
						continue
					}
					o := g.players[oid]
					if o.alive && math.Hypot(o.x-p.x, o.y-p.y) < 2.2 {
						adjTarget = true
						break
					}
				}
			}

			if adjTarget && p.botBombCD <= 0 {
				// Simulate bomb danger to verify escape exists!
				simDanger := danger
				simDanger[gy*GridSize+gx] = true
				for _, d := range dirs {
					for step := 1; step <= p.fireRange; step++ {
						nx, ny := gx+d[0]*step, gy+d[1]*step
						if nx < 0 || nx >= GridSize || ny < 0 || ny >= GridSize || g.grid[ny*GridSize+nx] != TileFloor {
							break
						}
						simDanger[ny*GridSize+nx] = true
					}
				}
				if ex, ey, ok := g.findNearestSafeTile(p, gx, gy, &simDanger); ok {
					p.bombQueued = true
					p.botBombCD = 2.6 + g.rng.Float64()*1.2
					p.botGoalX, p.botGoalY = ex, ey
					continue
				}
			}

			// Otherwise pick best safe adjacent floor tile (preferring items or center)
			bestScore := -1e9
			bx, by := gx, gy
			for _, d := range dirs {
				nx, ny := gx+d[0], gy+d[1]
				if nx <= 0 || nx >= GridSize-1 || ny <= 0 || ny >= GridSize-1 {
					continue
				}
				idx := ny*GridSize + nx
				if g.grid[idx] != TileFloor || danger[idx] {
					continue
				}
				score := g.rng.Float64() * 3.0
				for _, it := range g.items {
					if it.gx == nx && it.gy == ny {
						score += 15.0
					}
				}
				distCenter := math.Hypot(float64(nx)-7.0, float64(ny)-7.0)
				score -= distCenter * 0.25
				if score > bestScore {
					bestScore = score
					bx, by = nx, ny
				}
			}
			p.botGoalX, p.botGoalY = bx, by
		}

		tx, ty := float64(p.botGoalX)+0.5, float64(p.botGoalY)+0.5
		dx, dy := tx-p.x, ty-p.y
		if math.Hypot(dx, dy) > 0.08 {
			p.dirX, p.dirY = dx, dy
		} else {
			p.dirX, p.dirY = 0, 0
		}
	}
}

func (g *Game) GetState() any {
	grid := make(TileGrid, GridSize*GridSize)
	copy(grid, g.grid[:])

	bombCounts := make(map[string]int, len(g.bombs))
	for _, b := range g.bombs {
		bombCounts[b.ownerID]++
	}

	players := make([]PlayerState, 0, len(g.orderLen()))
	champName := ""
	blueAlive, redAlive := 0, 0
	for _, id := range g.playerOrder {
		p := g.players[id]
		if p.alive {
			if p.team == 0 {
				blueAlive++
			} else if p.team == 1 {
				redAlive++
			}
		}
		isChamp := g.championID != "" && p.id == g.championID && g.streaks[p.id] > 0
		if isChamp {
			champName = p.name
		}
		players = append(players, PlayerState{
			ID:          p.id,
			Name:        p.name,
			Team:        p.team,
			X:           int(math.Round(p.x * 100)),
			Y:           int(math.Round(p.y * 100)),
			FX:          math.Round(p.faceX*100) / 100,
			FY:          math.Round(p.faceY*100) / 100,
			Alive:       p.alive,
			Trapped:     math.Round(p.trappedT*10) / 10,
			Needles:     p.needles,
			InBush:      p.inBush,
			Color:       p.colorIdx,
			Hat:         p.hatIdx,
			MaxBombs:    p.maxBombs,
			ActiveBombs: bombCounts[p.id],
			Fire:        p.fireRange,
			SpeedLv:     p.speedLevel,
			CanKick:     p.canKick,
			CanThrow:    p.canThrow,
			Shield:      p.hasShield,
			Pierce:      p.pierceBomb,
			Mount:       p.mount,
			Invuln:      p.invulnT > 0,
			PickMsg:     p.lastPickup,
			KO:          p.kos,
			Emote:       p.emote,
			Wins:        g.wins[p.id],
			Streak:      g.streaks[p.id],
			Champion:    isChamp,
		})
	}

	bombs := make([]BombState, 0, len(g.bombs))
	dangerSet := make(map[int]bool)
	dirs := [4][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}
	for _, b := range g.bombs {
		zHeight := 0
		if b.airT > 0 && b.airDur > 0 {
			prog := 1.0 - b.airT/b.airDur
			zHeight = int(math.Round(math.Sin(prog*math.Pi) * 2.6 * 100))
		}
		bombs = append(bombs, BombState{
			ID:     b.id,
			X:      int(math.Round(b.x * 100)),
			Y:      int(math.Round(b.y * 100)),
			Z:      zHeight,
			Fuse:   math.Round(math.Max(0, b.fuse)*10) / 10,
			Pierce: b.pierce,
			Skin:   b.skin,
		})
		// Danger telegraph for bombs about to explode (< 0.85s)
		if b.airT <= 0 && b.fuse <= 0.85 {
			bx, by := int(math.Floor(b.x)), int(math.Floor(b.y))
			if bx >= 0 && bx < GridSize && by >= 0 && by < GridSize {
				dangerSet[by*GridSize+bx] = true
			}
			for _, d := range dirs {
				for step := 1; step <= b.fireRange; step++ {
					nx, ny := bx+d[0]*step, by+d[1]*step
					if nx < 0 || nx >= GridSize || ny < 0 || ny >= GridSize {
						break
					}
					t := g.grid[ny*GridSize+nx]
					if t == TileWall || t == TileSudden {
						break
					}
					dangerSet[ny*GridSize+nx] = true
					if t == TileCrate && !b.pierce {
						break
					}
				}
			}
		}
	}

	var dangers []int
	for idx := range dangerSet {
		dangers = append(dangers, idx)
	}

	var fires []int
	var fireSkins []FireState
	for i := range g.fires {
		if g.fires[i].timer > 0 {
			fires = append(fires, i)
			if g.fires[i].fireSkin != "" && g.fires[i].fireSkin != "water" {
				fireSkins = append(fireSkins, FireState{Idx: i, Skin: g.fires[i].fireSkin})
			}
		}
	}

	var bossSt *BossState
	if g.boss != nil {
		bossSt = &BossState{
			Alive:   g.boss.alive,
			X:       int(math.Round(g.boss.x * 100)),
			Y:       int(math.Round(g.boss.y * 100)),
			HP:      g.boss.hp,
			MaxHP:   g.boss.maxHP,
			Enraged: g.boss.enraged,
			Hit:     g.boss.hitFlash > 0,
		}
	}

	items := make([]ItemState, 0, len(g.items))
	for _, it := range g.items {
		items = append(items, ItemState{ID: it.id, X: it.gx, Y: it.gy, Type: it.kind})
	}

	timeLeft := math.Max(0, MaxRoundSeconds-g.elapsed)
	suddenIn := math.Max(0, SuddenDeathAt-g.elapsed)
	return GameState{
		GridSize:     GridSize,
		Mode:         g.gameMode,
		MapID:        g.activeMap,
		MapName:      mapNames[g.activeMap],
		SuddenDeath:  g.suddenDeath,
		SuddenIn:     math.Round(suddenIn*10) / 10,
		Grid:         grid,
		Features:     g.features,
		Players:      players,
		Boss:         bossSt,
		Bombs:        bombs,
		Fires:        fires,
		FireSkins:    fireSkins,
		Dangers:      dangers,
		Items:        items,
		KillFeed:     g.killFeed,
		TimeLeft:     math.Round(timeLeft*10) / 10,
		BlueAlive:    blueAlive,
		RedAlive:     redAlive,
		WinnerTeam:   g.winnerTeam,
		PlaceSeq:     g.placeSeq,
		BoomSeq:      g.boomSeq,
		PickupSeq:    g.pickupSeq,
		KickSeq:      g.kickSeq,
		ShieldSeq:    g.shieldSeq,
		ChampionID:   g.championID,
		ChampionName: champName,
		Top3:         g.top3,
	}
}

func (g *Game) orderLen() []string { return g.playerOrder }

func clamp(v, lo, hi float64) float64 {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}
