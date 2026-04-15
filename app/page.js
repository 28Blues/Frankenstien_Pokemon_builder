"use client";

import { useMemo, useState } from "react";

const SLOT_LABELS = {
  hp: "HP",
  atk: "Attack",
  def: "Defense",
  spa: "Sp. Attack",
  spd: "Sp. Defense",
  spe: "Speed",
  type: "Type",
  ability: "Ability",
  moves: "Moveset"
};

const STAT_MAP = {
  hp: "hp",
  atk: "attack",
  def: "defense",
  spa: "special-attack",
  spd: "special-defense",
  spe: "speed"
};

const DIFFICULTY_LIMITS = {
  easy: 251,
  normal: 649,
  hard: 1025
};

const DIFFICULTY_MULTIPLIER = {
  easy: 0.9,
  normal: 1,
  hard: 1.1
};

const TYPE_CHART = {
  normal: { rock: 0.5, ghost: 0, steel: 0.5 },
  fire: { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water: { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  grass: { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  ice: { fire: 0.5, water: 0.5, grass: 2, ground: 2, flying: 2, dragon: 2, steel: 0.5, ice: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison: { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying: { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic: { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug: { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
  rock: { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon: { dragon: 2, steel: 0.5, fairy: 0 },
  dark: { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel: { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy: { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 }
};

function mulberry32(seed) {
  let t = seed >>> 0;
  return function() {
    t += 0x6D2B79F5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function stringToSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildArchiveDates() {
  const dates = [];
  const today = new Date();
  for (let i = 1; i <= 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function getGenerationFromId(id) {
  if (id <= 151) return "Gen 1";
  if (id <= 251) return "Gen 2";
  if (id <= 386) return "Gen 3";
  if (id <= 493) return "Gen 4";
  if (id <= 649) return "Gen 5";
  if (id <= 721) return "Gen 6";
  if (id <= 809) return "Gen 7";
  if (id <= 905) return "Gen 8";
  return "Gen 9";
}

function generationRange(gen) {
  switch (gen) {
    case "Gen 1":
      return [1, 151];
    case "Gen 2":
      return [152, 251];
    case "Gen 3":
      return [252, 386];
    case "Gen 4":
      return [387, 493];
    case "Gen 5":
      return [494, 649];
    case "Gen 6":
      return [650, 721];
    case "Gen 7":
      return [722, 809];
    case "Gen 8":
      return [810, 905];
    case "Gen 9":
      return [906, 1025];
    default:
      return [1, 1025];
  }
}

function safeSprite(poke) {
  return (
    poke?.sprites?.other?.["official-artwork"]?.front_default ||
    poke?.sprites?.front_default ||
    ""
  );
}

function getStatValue(poke, statName) {
  return poke?.stats?.find((s) => s.stat.name === statName)?.base_stat || 0;
}

function formatName(value) {
  if (!value) return "";
  return value
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getTypeMultiplier(attackingType, defendingTypes) {
  let result = 1;
  for (const type of defendingTypes) {
    result *= TYPE_CHART[attackingType]?.[type] ?? 1;
  }
  return result;
}

function getAbilityMultiplier(abilityName) {
  const name = (abilityName || "").toLowerCase();

  if (["huge power", "pure power", "adaptability", "tough claws", "sheer force", "guts", "moxie", "blaze", "torrent", "overgrow", "swarm"].some((x) => name.includes(x))) {
    return 1.2;
  }
  if (["technician", "sharpness", "iron fist", "strong jaw", "download", "sniper", "reckless"].some((x) => name.includes(x))) {
    return 1.12;
  }
  if (["speed boost", "chlorophyll", "swift swim", "sand rush", "slush rush", "surge surfer"].some((x) => name.includes(x))) {
    return 1.1;
  }
  if (["levitate", "multiscale", "solid rock", "filter", "magic guard", "wonder guard"].some((x) => name.includes(x))) {
    return 1.08;
  }

  return 1.04;
}

function scoreMoves(selectedType, selectedMoves, defendingTypes) {
  let score = 0;

  for (const move of selectedMoves || []) {
    const power = move.power || 40;
    const moveType = move.type || selectedType;
    const stab = moveType === selectedType ? 1.5 : 1;
    const effectiveness = getTypeMultiplier(moveType, defendingTypes);
    const accuracy = (move.accuracy || 100) / 100;
    const classBonus = move.damageClass === "status" ? 0.55 : 1;
    score += power * stab * effectiveness * accuracy * classBonus;
  }

  return score;
}

async function buildHiddenEnemyCombatData(enemyPokemon) {
  const enemyTypes = enemyPokemon.types.map((t) => t.type.name);

  const enemyAbility =
    enemyPokemon.abilities?.[0]?.ability?.name || "pressure";

  const enemyMoveRefs = (enemyPokemon.moves || []).slice(0, 4) || [];

  const enemyMoves = [];

  for (const m of enemyMoveRefs) {
    try {
      const move = await fetchMoveByUrl(m.move.url);
      enemyMoves.push(move);
    } catch {
      // fallback if move fetch fails
      enemyMoves.push({
        name: "tackle",
        power: 40,
        accuracy: 100,
        type: "normal",
        damageClass: "physical"
      });
    }
  }

  return {
    types: enemyTypes,
    ability: enemyAbility,
    moves: enemyMoves
  };
}

function buildEnemyFranken(enemyPool) {
  const source = enemyPool.slice(0, 9);
  const statSlots = ["hp", "atk", "def", "spa", "spd", "spe"];
  const chosen = {};
  statSlots.forEach((slot, index) => {
    chosen[slot] = {
      pokemon: source[index],
      value: getStatValue(source[index], STAT_MAP[slot])
    };
  });

  const typePoke = source[6];
  const abilityPoke = source[7];
  const movesPoke = source[8];

  return {
    name: "Enemy Frankenstein",
    type: {
      pokemon: typePoke,
      value: typePoke.types?.[0]?.type?.name || "normal"
    },
    ability: {
      pokemon: abilityPoke,
      value: abilityPoke.abilities?.[0]?.ability?.name || "pressure"
    },
    moves: {
      pokemon: movesPoke,
      value: (movesPoke.moves || []).slice(0, 4).map((m) => ({
        name: m.move.name,
        url: m.move.url
      }))
    },
    slots: chosen
  };
}

async function fetchPokemonById(id) {
  const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
  if (!res.ok) throw new Error("Failed to fetch Pokémon.");
  return res.json();
}

async function fetchMoveByUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Failed to fetch move.");
  const data = await res.json();
  return {
    name: data.name,
    power: data.power,
    accuracy: data.accuracy,
    type: data.type?.name || "normal",
    damageClass: data.damage_class?.name || "physical"
  };
}

function Panel({ children, style }) {
  return (
    <div
      style={{
        background: "#111a2e",
        border: "1px solid #29324a",
        borderRadius: 16,
        padding: 16,
        ...style
      }}
    >
      {children}
    </div>
  );
}

export default function Page() {
  const archiveDates = useMemo(() => buildArchiveDates(), []);
  const [runType, setRunType] = useState("free");
  const [archiveDate, setArchiveDate] = useState(archiveDates[0] || getTodayDate());
  const [difficulty, setDifficulty] = useState("normal");
  const [generationFilter, setGenerationFilter] = useState("All");
  const [battleMode, setBattleMode] = useState("franken-vs-normal");
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentPokemon, setCurrentPokemon] = useState(null);
  const [queueIds, setQueueIds] = useState([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [slots, setSlots] = useState({});
  const [skipUsed, setSkipUsed] = useState(false);
  const [enemy, setEnemy] = useState(null);
  const [enemyFranken, setEnemyFranken] = useState(null);
  const [pendingChoice, setPendingChoice] = useState(null);
  const [moveSearch, setMoveSearch] = useState("");
  const [selectedMoveNames, setSelectedMoveNames] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const allSlotsFilled = Object.keys(SLOT_LABELS).every((slot) => slots[slot]);
  const selectedDate = runType === "daily" ? getTodayDate() : archiveDate;

  function buildSeed() {
    if (runType === "daily") return `daily-${getTodayDate()}-${difficulty}-${generationFilter}-${battleMode}`;
    if (runType === "archive") return `archive-${archiveDate}-${difficulty}-${generationFilter}-${battleMode}`;
    return `free-${Date.now()}-${Math.random()}`;
  }

  function generateQueue(seedString) {
    const rand = mulberry32(stringToSeed(seedString));
    const [minGen, maxGen] = generationRange(generationFilter);
    const difficultyMax = DIFFICULTY_LIMITS[difficulty];
    const upper = Math.min(maxGen, difficultyMax);
    const lower = Math.min(minGen, upper);
    const ids = [];
    for (let i = 0; i < 80; i++) {
      const id = lower + Math.floor(rand() * (upper - lower + 1));
      ids.push(Math.max(1, Math.min(1025, id)));
    }
    return ids;
  }

  async function prepareEnemyFromQueue(ids) {
    if (battleMode === "franken-vs-normal-team") {
      const teamIds = ids.slice(60, 63);
      const team = [];
      for (const id of teamIds) {
        team.push(await fetchPokemonById(id));
      }
      return { team };
    }

    if (battleMode === "franken-vs-franken") {
      const frankenIds = ids.slice(60, 69);
      const pool = [];
      for (const id of frankenIds) {
        pool.push(await fetchPokemonById(id));
      }
      return { franken: buildEnemyFranken(pool) };
    }

    return { normal: await fetchPokemonById(ids[60]) };
  }

  async function startRun() {
    try {
      setLoading(true);
      setError("");
      setResult(null);
      setSlots({});
      setSkipUsed(false);
      setPendingChoice(null);
      setMoveSearch("");
      setSelectedMoveNames([]);

      const seed = buildSeed();
      const ids = generateQueue(seed);
      const enemyData = await prepareEnemyFromQueue(ids);

      setQueueIds(ids);
      setQueueIndex(0);
      setEnemy(enemyData.normal || null);
      setEnemyFranken(enemyData.franken || null);
      if (enemyData.team) setEnemy({ team: enemyData.team });
      setStarted(true);

      const first = await fetchPokemonById(ids[0]);
      setCurrentPokemon(first);
      setQueueIndex(1);
    } catch (e) {
      setError(e.message || "Something went wrong starting the run.");
    } finally {
      setLoading(false);
    }
  }

  async function loadNextPokemon(nextIndex) {
    if (Object.keys(SLOT_LABELS).every((slot) => slots[slot])) {
      setCurrentPokemon(null);
      return;
    }

    if (nextIndex >= queueIds.length) {
      setCurrentPokemon(null);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const next = await fetchPokemonById(queueIds[nextIndex]);
      setCurrentPokemon(next);
      setQueueIndex(nextIndex + 1);
    } catch (e) {
      setError(e.message || "Failed to load the next Pokémon.");
    } finally {
      setLoading(false);
    }
  }

  function beginSlotAssignment(slot) {
    if (!currentPokemon || slots[slot]) return;

    if (["type", "ability", "moves"].includes(slot)) {
      setPendingChoice({ slot, pokemon: currentPokemon });
      setMoveSearch("");
      setSelectedMoveNames([]);
      return;
    }

    const exactValue = getStatValue(currentPokemon, STAT_MAP[slot]);
    const updated = {
      ...slots,
      [slot]: {
        pokemon: currentPokemon,
        value: exactValue
      }
    };
    setSlots(updated);

    const complete = Object.keys(SLOT_LABELS).every((s) => updated[s]);
    if (complete) {
      setCurrentPokemon(null);
    } else {
      loadNextPokemon(queueIndex);
    }
  }

function chooseType() {
  const inheritedTypes = pendingChoice.pokemon.types.map((t) => t.type.name);

  const updated = {
    ...slots,
    type: {
      pokemon: pendingChoice.pokemon,
      value: inheritedTypes
    }
  };
  setSlots(updated);
  setPendingChoice(null);

  const complete = Object.keys(SLOT_LABELS).every((s) => updated[s]);
  if (complete) {
    setCurrentPokemon(null);
  } else {
    loadNextPokemon(queueIndex);
  }
}

  function chooseAbility(value) {
    const updated = {
      ...slots,
      ability: {
        pokemon: pendingChoice.pokemon,
        value
      }
    };
    setSlots(updated);
    setPendingChoice(null);

    const complete = Object.keys(SLOT_LABELS).every((s) => updated[s]);
    if (complete) {
      setCurrentPokemon(null);
    } else {
      loadNextPokemon(queueIndex);
    }
  }

  async function confirmMoves() {
    if (!pendingChoice || selectedMoveNames.length !== 4) return;

    try {
      setLoading(true);
      const lookups = selectedMoveNames.map((name) =>
        pendingChoice.pokemon.moves.find((m) => m.move.name === name)
      );
      const detailed = await Promise.all(
        lookups.map((entry) => fetchMoveByUrl(entry.move.url))
      );

      const updated = {
        ...slots,
        moves: {
          pokemon: pendingChoice.pokemon,
          value: detailed
        }
      };
      setSlots(updated);
      setPendingChoice(null);
      setSelectedMoveNames([]);

      const complete = Object.keys(SLOT_LABELS).every((s) => updated[s]);
      if (complete) {
        setCurrentPokemon(null);
      } else {
        loadNextPokemon(queueIndex);
      }
    } catch (e) {
      setError(e.message || "Failed to fetch move details.");
    } finally {
      setLoading(false);
    }
  }

  function toggleMoveSelection(name) {
    setSelectedMoveNames((prev) => {
      if (prev.includes(name)) return prev.filter((x) => x !== name);
      if (prev.length >= 4) return prev;
      return [...prev, name];
    });
  }

  function skipCurrentPokemon() {
    if (skipUsed || !currentPokemon) return;
    setSkipUsed(true);
    loadNextPokemon(queueIndex);
  }

  function getPlayerTotalBase() {
    const statSlots = ["hp", "atk", "def", "spa", "spd", "spe"];
    return statSlots.reduce((sum, slot) => sum + (slots[slot]?.value || 0), 0);
  }

async function normalEnemyScore(enemyPokemon) {
  const enemyTypes = (enemyPokemon.types || []).map((t) => t.type.name);
  const enemyBase = (enemyPokemon.stats || []).reduce((sum, s) => sum + s.base_stat, 0);

  const playerTypes = Array.isArray(slots.type?.value)
    ? slots.type.value
    : [slots.type?.value || "normal"];

  const primaryType = playerTypes[0];
  const playerAbilityMult = getAbilityMultiplier(slots.ability?.value);
  const playerMoveScore = scoreMoves(primaryType, slots.moves?.value || [], enemyTypes);

  let playerTypePressure = 0;
  for (const t of playerTypes) {
    const multiplier = getTypeMultiplier(t, enemyTypes);
    playerTypePressure += (multiplier - 1) * 150;
  }

  const hiddenEnemy = await buildHiddenEnemyCombatData(enemyPokemon);
  const enemyAbilityMult = getAbilityMultiplier(hiddenEnemy.ability);
  const enemyMoveScore = scoreMoves(
    hiddenEnemy.types[0] || "normal",
    hiddenEnemy.moves,
    playerTypes
  );

  return {
    enemyName: formatName(enemyPokemon.name),
    enemySummary: `${formatName(enemyPokemon.name)} (${formatName(getGenerationFromId(enemyPokemon.id))})`,
    enemyTotal: Math.round(
      (enemyBase * enemyAbilityMult + enemyMoveScore) * DIFFICULTY_MULTIPLIER[difficulty]
    ),
    playerTotal: Math.round(
      (getPlayerTotalBase() * playerAbilityMult) + playerMoveScore + playerTypePressure
    ),
    breakdown: {
      playerBase: getPlayerTotalBase(),
      playerAbilityMultiplier: playerAbilityMult,
      playerMoveScore: Math.round(playerMoveScore),
      playerTypePressure: Number(playerTypePressure.toFixed(1)),
      enemyBase,
      enemyAbilityMultiplier: enemyAbilityMult,
      enemyMoveScore: Math.round(enemyMoveScore),
      difficultyMultiplier: DIFFICULTY_MULTIPLIER[difficulty]
    }
  };
}


  function frankenEnemyScore(enemyBuild) {
    const enemyType = enemyBuild.type.value;
    const enemyTypes = [enemyType];
    const enemyBase = Object.values(enemyBuild.slots).reduce((sum, item) => sum + item.value, 0);
    const enemyAbilityMult = getAbilityMultiplier(enemyBuild.ability.value);
    const playerTypes = Array.isArray(slots.type?.value) ? slots.type.value : [slots.type?.value || "normal"];
    const primaryType = playerTypes[0];
    const playerAbilityMult = getAbilityMultiplier(slots.ability?.value);
    const playerMoveScore = scoreMoves(primaryType, slots.moves?.value || [], enemyTypes);

    let playerTypePressure = 0;

    for (const t of playerTypes) {
      const multiplier = getTypeMultiplier(t, enemyTypes);

      playerTypePressure += (multiplier - 1) * 150;
    }

    return {
      enemyName: enemyBuild.name,
      enemySummary: `${enemyBuild.name} (${formatName(enemyType)} / ${formatName(enemyBuild.ability.value)})`,
      enemyTotal: Math.round(enemyBase * enemyAbilityMult * DIFFICULTY_MULTIPLIER[difficulty]),
      playerTotal: Math.round((getPlayerTotalBase() * playerAbilityMult) + playerMoveScore + playerTypePressure),
      breakdown: {
        playerBase: getPlayerTotalBase(),
        playerAbilityMultiplier: playerAbilityMult,
        playerMoveScore: Math.round(playerMoveScore),
        playerTypePressure: Number(playerTypePressure.toFixed(1)),
        enemyBase,
        enemyAbilityMultiplier: enemyAbilityMult,
        difficultyMultiplier: DIFFICULTY_MULTIPLIER[difficulty]
      }
    };
  }

  async function teamEnemyScore(team) {
  const playerTypes = Array.isArray(slots.type?.value)
    ? slots.type.value
    : [slots.type?.value || "normal"];

  const primaryType = playerTypes[0];
  const playerAbilityMult = getAbilityMultiplier(slots.ability?.value);

  let enemyBase = 0;
  let enemyBoosted = 0;
  let moveScore = 0;
  let typePressure = 0;

  for (const enemyPokemon of team) {
    const enemyTypes = (enemyPokemon.types || []).map((t) => t.type.name);
    const thisEnemyBase = (enemyPokemon.stats || []).reduce(
      (sum, s) => sum + s.base_stat,
      0
    );

enemyBase += thisEnemyBase;

moveScore += scoreMoves(primaryType, slots.moves?.value || [], enemyTypes);

for (const playerType of playerTypes) {
  const multiplier = getTypeMultiplier(playerType, enemyTypes);
  typePressure += (multiplier - 1) * 150;
}

    const hiddenEnemy = await buildHiddenEnemyCombatData(enemyPokemon);
    const enemyAbilityMult = getAbilityMultiplier(hiddenEnemy.ability);
    const enemyMoveScore = scoreMoves(
      hiddenEnemy.types[0] || "normal",
      hiddenEnemy.moves,
      playerTypes
    );

    enemyBoosted += (thisEnemyBase * enemyAbilityMult) + enemyMoveScore;
  }

  return {
    enemyName: "Enemy Team",
    enemySummary: team.map((p) => formatName(p.name)).join(", "),
    enemyTotal: Math.round(enemyBoosted * DIFFICULTY_MULTIPLIER[difficulty]),
    playerTotal: Math.round(
      (getPlayerTotalBase() * playerAbilityMult) + moveScore + typePressure
    ),
    breakdown: {
      playerBase: getPlayerTotalBase(),
      playerAbilityMultiplier: playerAbilityMult,
      playerMoveScore: Math.round(moveScore),
      playerTypePressure: Number(typePressure.toFixed(1)),
      enemyBase,
      enemyBoostedTotal: Math.round(enemyBoosted),
      difficultyMultiplier: DIFFICULTY_MULTIPLIER[difficulty]
    }
  };
}
  
  async function battle() {
    let data;
    if (battleMode === "franken-vs-franken" && enemyFranken) {

      data = frankenEnemyScore(enemyFranken);
    } else if (battleMode === "franken-vs-normal-team" && enemy?.team) {
      data = await teamEnemyScore(enemy.team);
    } else if (enemy) {
      data = await normalEnemyScore(enemy);
    } else {
      return;
    }

    const won = data.playerTotal >= data.enemyTotal;
    setResult({
      ...data,
      won
    });
  }

  const currentTypes = currentPokemon?.types?.map((t) => t.type.name) || [];
  const currentAbilities = currentPokemon?.abilities?.map((a) => a.ability.name) || [];
  const filteredMoves = useMemo(() => {
    if (!pendingChoice?.pokemon?.moves) return [];
    const search = moveSearch.trim().toLowerCase();
    const names = pendingChoice.pokemon.moves.map((m) => m.move.name);
    if (!search) return names.slice(0, 120);
    return names.filter((name) => name.includes(search)).slice(0, 120);
  }, [pendingChoice, moveSearch]);

  
  return (
    <main style={{ maxWidth: 1220, margin: "0 auto", padding: 24 }}>
      <h1 style={{ marginTop: 0 }}>🧪 Pokémon Frankenstein Draft</h1>
      <p style={{ color: "#cbd5e1", marginTop: -8 }}>
        Human-designed game concept, made real with AI-assisted code.
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 16, alignItems: "start" }}>
        <Panel>
          <h2 style={{ marginTop: 0 }}>Start a Run</h2>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
            <label>
              <div style={{ marginBottom: 6 }}>Run Type</div>
              <select value={runType} onChange={(e) => setRunType(e.target.value)} style={selectStyle}>
                <option value="free">Free Play</option>
                <option value="daily">Daily</option>
                <option value="archive">Archive</option>
              </select>
            </label>

            <label>
              <div style={{ marginBottom: 6 }}>Difficulty</div>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} style={selectStyle}>
                <option value="easy">Easy</option>
                <option value="normal">Normal</option>
                <option value="hard">Hard</option>
              </select>
            </label>

            <label>
              <div style={{ marginBottom: 6 }}>Generation Filter</div>
              <select value={generationFilter} onChange={(e) => setGenerationFilter(e.target.value)} style={selectStyle}>
                <option>All</option>
                <option>Gen 1</option>
                <option>Gen 2</option>
                <option>Gen 3</option>
                <option>Gen 4</option>
                <option>Gen 5</option>
                <option>Gen 6</option>
                <option>Gen 7</option>
                <option>Gen 8</option>
                <option>Gen 9</option>
              </select>
            </label>

            <label>
              <div style={{ marginBottom: 6 }}>Battle Mode</div>
              <select value={battleMode} onChange={(e) => setBattleMode(e.target.value)} style={selectStyle}>
                <option value="franken-vs-normal">Frankenstein vs Normal</option>
                <option value="franken-vs-franken">Frankenstein vs Frankenstein</option>
                <option value="franken-vs-normal-team">Frankenstein vs Normal Team</option>
              </select>
            </label>

            {runType === "archive" && (
              <label style={{ gridColumn: "1 / -1" }}>
                <div style={{ marginBottom: 6 }}>Archive Date</div>
                <select value={archiveDate} onChange={(e) => setArchiveDate(e.target.value)} style={selectStyle}>
                  {archiveDates.map((date) => (
                    <option key={date} value={date}>{date}</option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16 }}>
            <button onClick={startRun} style={primaryButton} disabled={loading}>
              {loading ? "Loading..." : started ? "Restart Run" : "Start Run"}
            </button>
            <div style={{ color: "#93c5fd", alignSelf: "center" }}>
              {runType === "daily" ? `Daily seed: ${selectedDate}` : runType === "archive" ? `Archive seed: ${selectedDate}` : "Free play uses a fresh random seed"}
            </div>
          </div>

          {error && <p style={{ color: "#fca5a5", marginTop: 12 }}>{error}</p>}
        </Panel>

        <Panel>
          <h2 style={{ marginTop: 0 }}>Enemy</h2>

          {!started && <p style={{ color: "#94a3b8" }}>Start a run to generate your enemy.</p>}

          {started && battleMode === "franken-vs-normal" && enemy && !enemy.team && (
            <EnemyCard name={enemy.name} sprite={safeSprite(enemy)} subtitle={`${formatName(getGenerationFromId(enemy.id))} • ${enemy.types.map((t) => formatName(t.type.name)).join(" / ")}`} />
          )}

          {started && battleMode === "franken-vs-normal-team" && enemy?.team && (
            <>
              <p style={{ marginTop: 0, color: "#cbd5e1" }}>Enemy Team</p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                {enemy.team.map((poke) => (
                  <EnemyCard key={poke.id} name={poke.name} sprite={safeSprite(poke)} subtitle={poke.types.map((t) => formatName(t.type.name)).join(" / ")} compact />
                ))}
              </div>
            </>
          )}

          {started && battleMode === "franken-vs-franken" && enemyFranken && (
            <>
              <p style={{ marginTop: 0, color: "#cbd5e1" }}>{enemyFranken.name}</p>
              <div style={{ color: "#94a3b8", marginBottom: 10 }}>
                Type: {formatName(enemyFranken.type.value)} • Ability: {formatName(enemyFranken.ability.value)}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                {Object.entries(enemyFranken.slots).map(([slot, data]) => (
                  <MiniSlot key={slot} label={SLOT_LABELS[slot]} name={data.pokemon.name} value={data.value} />
                ))}
              </div>
            </>
          )}
        </Panel>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.05fr 1fr", gap: 16, marginTop: 16, alignItems: "start" }}>
        <Panel>
          <h2 style={{ marginTop: 0 }}>Current Pokémon</h2>

          {!started && <p style={{ color: "#94a3b8" }}>Start a run to begin drafting.</p>}

          {started && !currentPokemon && !allSlotsFilled && (
            <p style={{ color: "#94a3b8" }}>Loading next Pokémon...</p>
          )}

          {started && allSlotsFilled && !currentPokemon && (
            <p style={{ color: "#86efac" }}>Draft complete. Battle when ready.</p>
          )}

          {currentPokemon && (
            <>
              <div style={{ display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
                <img src={safeSprite(currentPokemon)} alt={currentPokemon.name} width={180} height={180} style={{ imageRendering: "pixelated", background: "#0b1220", borderRadius: 14 }} />
                <div>
                  <h3 style={{ marginTop: 0, marginBottom: 8 }}>{formatName(currentPokemon.name)}</h3>
                  <div style={{ color: "#94a3b8", marginBottom: 8 }}>{formatName(getGenerationFromId(currentPokemon.id))}</div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {currentTypes.map((type) => (
                      <span key={type} style={pillStyle}>{formatName(type)}</span>
                    ))}
                  </div>
                </div>
              </div>

              {!pendingChoice && (
                <>
                  <p style={{ color: "#cbd5e1", marginTop: 18 }}>
                    Choose what this Pokémon should contribute. You do not know the next Pokémon.
                  </p>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
                    {Object.keys(SLOT_LABELS).map((slot) => (
                      <button
                        key={slot}
                        style={{
                          ...slotButton,
                          opacity: slots[slot] ? 0.45 : 1,
                          cursor: slots[slot] ? "not-allowed" : "pointer"
                        }}
                        disabled={!!slots[slot]}
                        onClick={() => beginSlotAssignment(slot)}
                      >
                        Use for {SLOT_LABELS[slot]}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: "flex", gap: 12, marginTop: 14, flexWrap: "wrap" }}>
                    <button onClick={skipCurrentPokemon} style={secondaryButton} disabled={skipUsed}>
                      {skipUsed ? "Skip Used" : "Skip This Pokémon"}
                    </button>
                    <div style={{ color: "#f8fafc", alignSelf: "center" }}>
                      Slots filled: {Object.keys(slots).length} / 9
                    </div>
                  </div>
                </>
              )}

              {pendingChoice?.slot === "type" && (
                <ChoiceBox title="Choose the exact inherited type">
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
  		      style={primaryButton}
  		      onClick={() => chooseType()}
		    >
  		      Inherit {pendingChoice.pokemon.types
    		      .map((t) => formatName(t.type.name))
    		      .join(" / ")}
		    </button>
                  </div>
                </ChoiceBox>
              )}

              {pendingChoice?.slot === "ability" && (
                <ChoiceBox title="Choose the exact inherited ability">
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {currentAbilities.map((ability) => (
                      <button key={ability} style={primaryButton} onClick={() => chooseAbility(ability)}>
                        {formatName(ability)}
                      </button>
                    ))}
                  </div>
                </ChoiceBox>
              )}

              {pendingChoice?.slot === "moves" && (
                <ChoiceBox title="Choose exactly 4 moves from this Pokémon">
                  <input
                    placeholder="Search moves"
                    value={moveSearch}
                    onChange={(e) => setMoveSearch(e.target.value)}
                    style={{ ...selectStyle, marginBottom: 12, width: "100%" }}
                  />
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
                    {selectedMoveNames.map((name) => (
                      <span key={name} style={pillStyle}>{formatName(name)}</span>
                    ))}
                  </div>
                  <div style={{ maxHeight: 260, overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
                    {filteredMoves.map((moveName) => {
                      const chosen = selectedMoveNames.includes(moveName);
                      return (
                        <button
                          key={moveName}
                          onClick={() => toggleMoveSelection(moveName)}
                          style={{
                            ...slotButton,
                            background: chosen ? "#1d4ed8" : "#16233d",
                            borderColor: chosen ? "#60a5fa" : "#314261"
                          }}
                        >
                          {formatName(moveName)}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ display: "flex", gap: 12, marginTop: 12, alignItems: "center", flexWrap: "wrap" }}>
                    <button
                      onClick={confirmMoves}
                      style={primaryButton}
                      disabled={selectedMoveNames.length !== 4 || loading}
                    >
                      Confirm Moveset
                    </button>
                    <span style={{ color: "#cbd5e1" }}>{selectedMoveNames.length} / 4 selected</span>
                  </div>
                </ChoiceBox>
              )}
            </>
          )}
        </Panel>

        <Panel>
          <h2 style={{ marginTop: 0 }}>Your Frankenstein Build</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
            {Object.entries(SLOT_LABELS).map(([slot, label]) => (
              <BuildCard key={slot} slot={slot} label={label} data={slots[slot]} />
            ))}
          </div>

          <div style={{ marginTop: 16, display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button onClick={battle} style={primaryButton} disabled={!allSlotsFilled}>
              Battle
            </button>
            <div style={{ color: "#cbd5e1", alignSelf: "center" }}>
              {allSlotsFilled ? "All slots filled." : "Fill all 9 slots to battle."}
            </div>
          </div>

          {result && (
            <div style={{ marginTop: 18, background: result.won ? "#0f2f1f" : "#3a1720", border: "1px solid #475569", borderRadius: 14, padding: 14 }}>
              <h3 style={{ marginTop: 0, color: result.won ? "#86efac" : "#fda4af" }}>
                {result.won ? "You Win!" : "You Lose!"}
              </h3>
              <p style={{ marginTop: 0 }}>
                <strong>Your Total:</strong> {result.playerTotal} &nbsp; | &nbsp;
                <strong>Enemy Total:</strong> {result.enemyTotal}
              </p>
              <p style={{ color: "#cbd5e1" }}>
                <strong>Enemy:</strong> {result.enemySummary}
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
                <SmallInfo label="Player Base Stats" value={result.breakdown.playerBase} />
                <SmallInfo label="Player Ability Multiplier" value={result.breakdown.playerAbilityMultiplier} />
                <SmallInfo label="Player Move Score" value={result.breakdown.playerMoveScore} />
                <SmallInfo label="Player Type Pressure" value={result.breakdown.playerTypePressure} />
                <SmallInfo label="Enemy Base" value={result.breakdown.enemyBase} />
                <SmallInfo label="Difficulty Multiplier" value={result.breakdown.difficultyMultiplier} />
              </div>
            </div>
          )}
        </Panel>
      </div>
    </main>
  );
}

function EnemyCard({ name, sprite, subtitle, compact = false }) {
  return (
    <div style={{ background: "#0b1220", border: "1px solid #27354f", borderRadius: 14, padding: compact ? 8 : 12, textAlign: "center" }}>
      {sprite ? <img src={sprite} alt={name} width={compact ? 84 : 120} height={compact ? 84 : 120} style={{ imageRendering: "pixelated" }} /> : null}
      <div style={{ fontWeight: 700 }}>{formatName(name)}</div>
      <div style={{ color: "#94a3b8", fontSize: 13 }}>{subtitle}</div>
    </div>
  );
}

function MiniSlot({ label, name, value }) {
  return (
    <div style={{ background: "#0b1220", border: "1px solid #27354f", borderRadius: 12, padding: 8 }}>
      <div style={{ color: "#93c5fd", fontSize: 12 }}>{label}</div>
      <div style={{ fontWeight: 700, fontSize: 14 }}>{formatName(name)}</div>
      <div style={{ color: "#cbd5e1", fontSize: 13 }}>Exact value: {value}</div>
    </div>
  );
}

function BuildCard({ slot, label, data }) {
  if (!data) {
    return (
      <div style={{ background: "#0b1220", border: "1px dashed #334155", borderRadius: 14, padding: 12, minHeight: 130 }}>
        <div style={{ color: "#93c5fd", fontWeight: 700 }}>{label}</div>
        <div style={{ color: "#64748b", marginTop: 12 }}>Empty</div>
      </div>
    );
  }

  const poke = data.pokemon;
  const sprite = safeSprite(poke);

  return (
    <div style={{ background: "#0b1220", border: "1px solid #27354f", borderRadius: 14, padding: 12, minHeight: 130 }}>
      <div style={{ color: "#93c5fd", fontWeight: 700, marginBottom: 8 }}>{label}</div>
      {sprite ? <img src={sprite} alt={poke.name} width={64} height={64} style={{ imageRendering: "pixelated" }} /> : null}
      <div style={{ fontWeight: 700 }}>{formatName(poke.name)}</div>
      {["hp", "atk", "def", "spa", "spd", "spe"].includes(slot) && (
        <div style={{ color: "#cbd5e1", fontSize: 14 }}>Exact value: {data.value}</div>
      )}
      {slot === "type" && (
  	<div style={{ color: "#cbd5e1", fontSize: 14 }}>
    	 Exact type: {Array.isArray(data.value)
      	   ? data.value.map((t) => formatName(t)).join(" / ")
      	   : formatName(data.value)}
  	</div>
      )}
      {slot === "ability" && (
        <div style={{ color: "#cbd5e1", fontSize: 14 }}>Exact ability: {formatName(data.value)}</div>
      )}
      {slot === "moves" && (
        <div style={{ color: "#cbd5e1", fontSize: 13 }}>
          Exact moves:
          <ul style={{ paddingLeft: 18, marginTop: 6, marginBottom: 0 }}>
            {data.value.map((move) => (
              <li key={move.name}>{formatName(move.name)} {move.power ? `(${move.power})` : ""}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ChoiceBox({ title, children }) {
  return (
    <div style={{ marginTop: 16, background: "#0b1220", border: "1px solid #334155", borderRadius: 14, padding: 14 }}>
      <div style={{ fontWeight: 700, marginBottom: 10 }}>{title}</div>
      {children}
    </div>
  );
}

function SmallInfo({ label, value }) {
  return (
    <div style={{ background: "#0b1220", border: "1px solid #27354f", borderRadius: 10, padding: 10 }}>
      <div style={{ fontSize: 12, color: "#93c5fd" }}>{label}</div>
      <div style={{ fontWeight: 700 }}>{String(value)}</div>
    </div>
  );
}

const pillStyle = {
  display: "inline-block",
  background: "#1e293b",
  color: "#e2e8f0",
  border: "1px solid #475569",
  borderRadius: 9999,
  padding: "6px 10px",
  fontSize: 13,
  fontWeight: 700
};

const selectStyle = {
  width: "100%",
  background: "#0b1220",
  color: "#eef2ff",
  border: "1px solid #334155",
  borderRadius: 10,
  padding: "10px 12px"
};

const primaryButton = {
  background: "#2563eb",
  color: "white",
  border: "none",
  borderRadius: 10,
  padding: "10px 14px",
  fontWeight: 700,
  cursor: "pointer"
};

const secondaryButton = {
  background: "#334155",
  color: "white",
  border: "none",
  borderRadius: 10,
  padding: "10px 14px",
  fontWeight: 700,
  cursor: "pointer"
};

const slotButton = {
  background: "#16233d",
  color: "#eef2ff",
  border: "1px solid #314261",
  borderRadius: 10,
  padding: "10px 8px",
  fontWeight: 700
};
