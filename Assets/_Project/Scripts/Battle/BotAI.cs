using System.Collections.Generic;
using UnityEngine;

public class BotAI : MonoBehaviour
{
    public float maxEnergy = 10f;
    public float startEnergy = 5f;
    public float regenDuration = 2.4f;
    public float thinkInterval = 1.2f;
    public float pushThreshold = 8f;
    public float defenseLineX = 0f;
    public List<UnitStats> moldDeck = new();

    float currentEnergy;
    float thinkTimer;

    void Awake()
    {
        currentEnergy = startEnergy;
        thinkTimer = 1.5f;
    }

    void Update()
    {
        if (BattleTimer.Instance != null && BattleTimer.Instance.IsGameOver)
            return;

        if (currentEnergy < maxEnergy)
        {
            float rate = (EnergySystem.Instance != null && EnergySystem.Instance.isDoubleRate) ? 2f : 1f;
            currentEnergy = Mathf.Min(maxEnergy, currentEnergy + (Time.deltaTime * rate) / regenDuration);
        }

        thinkTimer -= Time.deltaTime;
        if (thinkTimer <= 0f)
        {
            thinkTimer = thinkInterval * Random.Range(0.8f, 1.2f);
            DecideAction();
        }
    }

    void DecideAction()
    {
        if (UnitManager.Instance == null || UnitSpawner.Instance == null || moldDeck == null || moldDeck.Count == 0)
            return;

        List<Unit> playerUnits = UnitManager.Instance.GetUnits(TeamSide.Left);
        Unit frontThreat = null;
        float maxX = float.MinValue;

        foreach (Unit u in playerUnits)
        {
            if (u == null || !u.IsAlive) continue;
            if (u.transform.position.x > defenseLineX && u.transform.position.x > maxX)
            {
                maxX = u.transform.position.x;
                frontThreat = u;
            }
        }

        if (frontThreat != null)
        {
            UnitType threatType = frontThreat.stats != null ? frontThreat.stats.unitType : UnitType.Melee;
            if (threatType == UnitType.Flying || threatType == UnitType.Ranged)
            {
                if (TrySpawnByType(UnitType.Ranged)) return;
                if (TrySpawnByType(UnitType.Melee)) return;
            }
            else if (threatType == UnitType.Siege)
            {
                if (TrySpawnByType(UnitType.Melee)) return;
                if (TrySpawnByType(UnitType.Ranged)) return;
            }
            else
            {
                if (TrySpawnByType(UnitType.Melee)) return;
                if (TrySpawnByType(UnitType.Ranged)) return;
                if (TrySpawnByType(UnitType.Siege)) return;
            }
            return;
        }

        List<Unit> botUnits = UnitManager.Instance.GetUnits(TeamSide.Right);
        bool hasPushingUnit = false;
        foreach (Unit u in botUnits)
        {
            if (u != null && u.IsAlive)
            {
                hasPushingUnit = true;
                break;
            }
        }

        if (hasPushingUnit && currentEnergy >= 6f)
        {
            if (TrySpawnByType(UnitType.Ranged)) return;
        }

        if (currentEnergy >= pushThreshold)
        {
            if (TrySpawnByType(UnitType.Siege)) return;
            if (TrySpawnByType(UnitType.Ranged)) return;
            TrySpawnByType(UnitType.Melee);
        }
    }

    bool TrySpawnByType(UnitType targetType)
    {
        List<UnitStats> candidates = new();
        foreach (UnitStats card in moldDeck)
        {
            if (card == null || card.unitType != targetType) continue;
            float cost = card.manaCost > 0 ? card.manaCost : 3f;
            if (currentEnergy >= cost)
                candidates.Add(card);
        }

        if (candidates.Count == 0)
            return false;

        UnitStats chosen = candidates[Random.Range(0, candidates.Count)];
        float chosenCost = chosen.manaCost > 0 ? chosen.manaCost : 3f;
        currentEnergy -= chosenCost;
        UnitSpawner.Instance.Spawn(TeamSide.Right, chosen);
        return true;
    }
}
