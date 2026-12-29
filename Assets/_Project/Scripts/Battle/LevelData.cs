using System;
using System.Collections.Generic;

[Serializable]
public class LevelData
{
    public int schemaVersion;
    public string levelId;
    public int chapter;
    public int stage;
    public string name;
    public string description;
    public int recommendedPlayerLevel;
    public List<string> playerDeck = new();
    public float matchDuration = 120f;
    public float suddenDeathDuration = 60f;
    public float doubleEnergyAt = 60f;
    public TowerConfig towers;
    public List<WaveData> waves = new();
    public BotAIConfig botAI;
    public RewardConfig rewards;
}

[Serializable]
public class TowerConfig
{
    public int enemyLevel;
    public float stepTowerHpMult = 1f;
    public float mainTowerHpMult = 1f;
    public bool mainStartAwake;
}

[Serializable]
public class WaveData
{
    public string id;
    public string triggerType;
    public float triggerValue;
    public string unitId;
    public int unitLevel;
    public int count = 1;
    public float spawnInterval = 1f;
    public float repeatEvery;
    public int repeatCount = 1;
    public string note;
}

[Serializable]
public class BotAIConfig
{
    public bool enabled;
    public List<string> deck = new();
    public int cardLevel;
    public float energyRegenMult = 1f;
    public float thinkInterval = 1.5f;
    public float pushThreshold = 8f;
    public int clusterSpellMin = 4;
}

[Serializable]
public class RewardConfig
{
    public int gold;
    public int firstClearGems;
    public string unlockCardId;
}
