using System.Collections.Generic;
using UnityEngine;

public class UnitManager : MonoBehaviour
{
    public static UnitManager Instance { get; private set; }

    readonly List<Unit> leftUnits  = new();
    readonly List<Unit> rightUnits = new();

    readonly List<Tower> leftTowers = new();
    readonly List<Tower> rightTowers = new();

    void Awake()
    {
        Instance = this;
        InitTowers();
    }

    void InitTowers()
    {
        leftTowers.Clear();
        rightTowers.Clear();
        Tower[] towers = FindObjectsByType<Tower>(FindObjectsSortMode.None);
        foreach (Tower t in towers)
        {
            if (t.team == TeamSide.Left) leftTowers.Add(t);
            else rightTowers.Add(t);
        }
    }

    void OnEnable()
    {
        GameEvents.OnUnitSpawned += Register;
        GameEvents.OnUnitDied += Unregister;
        GameEvents.OnTowerDestroyed += HandleTowerDestroyed;
    }

    void OnDisable()
    {
        GameEvents.OnUnitSpawned -= Register;
        GameEvents.OnUnitDied -= Unregister;
        GameEvents.OnTowerDestroyed -= HandleTowerDestroyed;
    }

    public void Register(Unit u)
    {
        if (u.team == TeamSide.Left) leftUnits.Add(u);
        else rightUnits.Add(u);
    }

    public void Unregister(Unit u)
    {
        if (u.team == TeamSide.Left) leftUnits.Remove(u);
        else rightUnits.Remove(u);
    }

    void HandleTowerDestroyed(Tower t)
    {
        if (t.team == TeamSide.Left) leftTowers.Remove(t);
        else rightTowers.Remove(t);
    }

    public List<Unit> GetUnits(TeamSide team)
    {
        return team == TeamSide.Left ? leftUnits : rightUnits;
    }

    bool CanTargetUnit(Unit self, Unit other)
    {
        if (self.stats == null || other.stats == null) return true;
        bool otherFlying = other.stats.unitType == UnitType.Flying;
        if (otherFlying)
            return self.stats.attackTarget == AttackTarget.Air || self.stats.attackTarget == AttackTarget.Both;
        return self.stats.attackTarget == AttackTarget.Ground || self.stats.attackTarget == AttackTarget.Both;
    }

    public void DealAreaDamage(TeamSide attackerTeam, float centerX, float radius, float unitDamage, float towerDamage)
    {
        List<Unit> enemies = new List<Unit>(attackerTeam == TeamSide.Left ? rightUnits : leftUnits);
        foreach (Unit e in enemies)
        {
            if (e == null || !e.IsAlive) continue;
            if (Mathf.Abs(e.transform.position.x - centerX) <= radius + e.Radius)
                e.TakeDamage(unitDamage);
        }

        List<Tower> towers = new List<Tower>(attackerTeam == TeamSide.Left ? rightTowers : leftTowers);
        foreach (Tower t in towers)
        {
            if (t == null || !t.IsAlive) continue;
            if (Mathf.Abs(t.transform.position.x - centerX) <= radius + t.Radius)
                t.TakeDamage(towerDamage);
        }
    }

    public IDamageable FindNearestTarget(Unit self)
    {
        bool isLeft = self.team == TeamSide.Left;
        bool buildingsOnly = self.stats != null && self.stats.unitType == UnitType.Siege;
        List<Unit> enemies = isLeft ? rightUnits : leftUnits;
        List<Tower> enemyTowers = isLeft ? rightTowers : leftTowers;

        Unit nearestEnemy = null;
        float minUnitDist = float.MaxValue;

        if (!buildingsOnly)
        {
            foreach (Unit e in enemies)
            {
                if (e == null || !e.IsAlive || !CanTargetUnit(self, e)) continue;
                bool inFront = isLeft ? (e.transform.position.x >= self.transform.position.x - 0.2f)
                                      : (e.transform.position.x <= self.transform.position.x + 0.2f);
                if (!inFront) continue;

                float d = Mathf.Abs(self.transform.position.x - e.transform.position.x);
                if (d < minUnitDist)
                {
                    minUnitDist = d;
                    nearestEnemy = e;
                }
            }
        }

        Tower nearestTower = null;
        float minTowerDist = float.MaxValue;

        foreach (Tower t in enemyTowers)
        {
            if (t == null || !t.IsAlive) continue;
            bool inFront = isLeft ? (t.transform.position.x >= self.transform.position.x - 0.2f)
                                  : (t.transform.position.x <= self.transform.position.x + 0.2f);
            if (!inFront) continue;

            float d = Mathf.Abs(self.transform.position.x - t.transform.position.x);
            if (d < minTowerDist)
            {
                minTowerDist = d;
                nearestTower = t;
            }
        }

        if (nearestEnemy == null)
            return nearestTower;

        if (nearestTower == null)
            return nearestEnemy;

        float unitGap = minUnitDist - (self.Radius + nearestEnemy.Radius);
        float towerGap = minTowerDist - (self.Radius + nearestTower.Radius);

        return towerGap < unitGap ? nearestTower : nearestEnemy;
    }

    public Unit FindNearestEnemyUnit(TeamSide myTeam, Vector3 myPos, float maxRange)
    {
        List<Unit> enemies = myTeam == TeamSide.Left ? rightUnits : leftUnits;
        Unit nearest = null;
        float minDist = float.MaxValue;

        foreach (Unit e in enemies)
        {
            if (e == null || !e.IsAlive) continue;
            float d = Mathf.Abs(myPos.x - e.transform.position.x);
            if (d <= maxRange && d < minDist)
            {
                minDist = d;
                nearest = e;
            }
        }

        return nearest;
    }
}
