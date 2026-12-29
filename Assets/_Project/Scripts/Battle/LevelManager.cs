using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

public class LevelManager : MonoBehaviour
{
    [Serializable]
    public struct UnitIdMapping
    {
        public string unitId;
        public UnitStats stats;
    }

    class WaveRuntime
    {
        public WaveData data;
        public float nextTriggerTime;
        public int repeatsDone;
        public bool done;
    }

    public string levelResourcePath = "Levels/CH1_01";
    public TextAsset overrideLevelJson;
    public UnitStats fallbackEnemyStats;
    public List<UnitIdMapping> unitCatalog = new();

    LevelData currentLevel;
    readonly List<WaveRuntime> waveRuntimes = new();
    readonly Dictionary<string, UnitStats> unitLookup = new();

    Tower enemyStepTower;
    Tower enemyMainTower;
    float elapsed;

    public LevelData CurrentLevel => currentLevel;

    void Awake()
    {
        unitLookup.Clear();
        foreach (UnitIdMapping entry in unitCatalog)
        {
            if (!string.IsNullOrEmpty(entry.unitId) && entry.stats != null)
                unitLookup[entry.unitId] = entry.stats;
        }
    }

    void OnEnable()
    {
        GameEvents.OnTowerDestroyed += HandleTowerDestroyed;
    }

    void OnDisable()
    {
        GameEvents.OnTowerDestroyed -= HandleTowerDestroyed;
    }

    void Start()
    {
        TextAsset jsonAsset = overrideLevelJson != null
            ? overrideLevelJson
            : Resources.Load<TextAsset>(levelResourcePath);

        if (jsonAsset == null)
            return;

        currentLevel = JsonUtility.FromJson<LevelData>(jsonAsset.text);
        if (currentLevel == null)
            return;

        ApplyLevelConfig();
    }

    void ApplyLevelConfig()
    {
        if (BattleTimer.Instance != null)
            BattleTimer.Instance.Configure(currentLevel.matchDuration, currentLevel.suddenDeathDuration, currentLevel.doubleEnergyAt);

        Tower[] towers = FindObjectsByType<Tower>(FindObjectsSortMode.None);
        foreach (Tower t in towers)
        {
            if (t.team != TeamSide.Right) continue;
            if (t.towerType == TowerType.StepTower)
            {
                enemyStepTower = t;
                if (currentLevel.towers != null && currentLevel.towers.stepTowerHpMult > 0f)
                {
                    t.maxHp *= currentLevel.towers.stepTowerHpMult;
                    t.currentHp = t.maxHp;
                }
            }
            else if (t.towerType == TowerType.MainHouse)
            {
                enemyMainTower = t;
                if (currentLevel.towers != null)
                {
                    if (currentLevel.towers.mainTowerHpMult > 0f)
                    {
                        t.maxHp *= currentLevel.towers.mainTowerHpMult;
                        t.currentHp = t.maxHp;
                    }
                    if (currentLevel.towers.mainStartAwake)
                        t.isAwake = true;
                }
            }
        }

        BotAI bot = FindFirstObjectByType<BotAI>();
        if (bot != null && currentLevel.botAI != null)
        {
            bot.enabled = currentLevel.botAI.enabled;
            if (currentLevel.botAI.thinkInterval > 0f)
                bot.thinkInterval = currentLevel.botAI.thinkInterval;
            if (currentLevel.botAI.pushThreshold > 0f)
                bot.pushThreshold = currentLevel.botAI.pushThreshold;
        }

        if (UnitSpawner.Instance != null && currentLevel.playerDeck != null && currentLevel.playerDeck.Count > 0)
        {
            List<UnitStats> mappedDeck = new();
            foreach (string id in currentLevel.playerDeck)
            {
                UnitStats s = ResolveUnit(id, null);
                if (s != null)
                    mappedDeck.Add(s);
            }
            if (mappedDeck.Count > 0)
                UnitSpawner.Instance.SetDeck(mappedDeck);
        }

        waveRuntimes.Clear();
        if (currentLevel.waves != null)
        {
            foreach (WaveData w in currentLevel.waves)
            {
                waveRuntimes.Add(new WaveRuntime
                {
                    data = w,
                    nextTriggerTime = w.triggerValue,
                    repeatsDone = 0,
                    done = false
                });
            }
        }
    }

    void Update()
    {
        if (currentLevel == null) return;
        if (BattleTimer.Instance != null && BattleTimer.Instance.IsGameOver) return;

        elapsed += Time.deltaTime;

        foreach (WaveRuntime wr in waveRuntimes)
        {
            if (wr.done || wr.data == null) continue;

            if (wr.data.triggerType == "Time")
            {
                int maxRepeats = Mathf.Max(1, wr.data.repeatCount);
                if (elapsed >= wr.nextTriggerTime)
                {
                    StartCoroutine(SpawnWaveRoutine(wr.data));
                    wr.repeatsDone++;
                    if (wr.data.repeatEvery > 0f && wr.repeatsDone < maxRepeats)
                        wr.nextTriggerTime += wr.data.repeatEvery;
                    else
                        wr.done = true;
                }
            }
            else if (wr.data.triggerType == "StepTowerHpBelow")
            {
                if (enemyStepTower != null && enemyStepTower.IsAlive && enemyStepTower.maxHp > 0f)
                {
                    float hpPercent = (enemyStepTower.currentHp / enemyStepTower.maxHp) * 100f;
                    if (hpPercent <= wr.data.triggerValue)
                    {
                        wr.done = true;
                        StartCoroutine(SpawnWaveRoutine(wr.data));
                    }
                }
            }
            else if (wr.data.triggerType == "MainTowerHpBelow")
            {
                if (enemyMainTower != null && enemyMainTower.IsAlive && enemyMainTower.maxHp > 0f)
                {
                    float hpPercent = (enemyMainTower.currentHp / enemyMainTower.maxHp) * 100f;
                    if (hpPercent <= wr.data.triggerValue)
                    {
                        wr.done = true;
                        StartCoroutine(SpawnWaveRoutine(wr.data));
                    }
                }
            }
        }
    }

    void HandleTowerDestroyed(Tower t)
    {
        if (t == null || t.team != TeamSide.Right || t.towerType != TowerType.StepTower)
            return;

        foreach (WaveRuntime wr in waveRuntimes)
        {
            if (wr.done || wr.data == null) continue;
            if (wr.data.triggerType == "OnStepTowerDestroyed")
            {
                wr.done = true;
                StartCoroutine(SpawnWaveRoutine(wr.data));
            }
        }
    }

    IEnumerator SpawnWaveRoutine(WaveData wave)
    {
        UnitStats stats = ResolveUnit(wave.unitId, fallbackEnemyStats);
        if (stats == null || UnitSpawner.Instance == null)
            yield break;

        int total = Mathf.Max(1, wave.count);
        for (int i = 0; i < total; i++)
        {
            if (BattleTimer.Instance != null && BattleTimer.Instance.IsGameOver)
                yield break;

            UnitSpawner.Instance.Spawn(TeamSide.Right, stats);

            if (i < total - 1 && wave.spawnInterval > 0f)
                yield return new WaitForSeconds(wave.spawnInterval);
        }
    }

    UnitStats ResolveUnit(string unitId, UnitStats fallback)
    {
        if (!string.IsNullOrEmpty(unitId) && unitLookup.TryGetValue(unitId, out UnitStats found))
            return found;
        return fallback;
    }
}
