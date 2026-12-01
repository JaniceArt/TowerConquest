using UnityEngine;

public enum TeamSide { Left, Right }
public enum TowerType { MainHouse, StepTower }

public class Tower : MonoBehaviour, IDamageable
{
    public TeamSide team;
    public TowerType towerType;
    public float maxHp = 1000f;
    public float currentHp;
    public float damage = 20f;
    public float attackCooldown = 1f;
    public bool isAwake;

    float attackTimer;

    public TeamSide Team => team;
    public Vector3 Position => transform.position;
    public float Radius => towerType == TowerType.MainHouse
        ? MapConfig.ToUnity(MapConfig.MainHouseDiam * 0.5f)
        : MapConfig.ToUnity(MapConfig.StepTowerDiam * 0.5f);

    public float AttackRange => towerType == TowerType.MainHouse
        ? MapConfig.ToUnity(MapConfig.MainHouseRange)
        : MapConfig.ToUnity(MapConfig.StepTowerRange);

    void Awake()
    {
        if (currentHp <= 0f)
            currentHp = maxHp > 0f ? maxHp : 1000f;

        if (towerType == TowerType.StepTower)
            isAwake = true;

        if (damage <= 0f)
            damage = 20f;

        if (attackCooldown <= 0f)
            attackCooldown = towerType == TowerType.StepTower ? 0.8f : 1f;
    }

    void OnEnable()
    {
        GameEvents.OnTowerDestroyed += OnAnyTowerDestroyed;
    }

    void OnDisable()
    {
        GameEvents.OnTowerDestroyed -= OnAnyTowerDestroyed;
    }

    void Update()
    {
        if (!isAwake || !IsAlive) return;

        attackTimer += Time.deltaTime;
        if (attackTimer >= attackCooldown)
        {
            Unit target = UnitManager.Instance?.FindNearestEnemyUnit(team, transform.position, AttackRange);
            if (target != null && target.IsAlive)
            {
                attackTimer = 0f;
                target.TakeDamage(damage);
            }
        }
    }

    void OnAnyTowerDestroyed(Tower t)
    {
        if (t != null && t.team == team && t.towerType == TowerType.StepTower && towerType == TowerType.MainHouse)
        {
            isAwake = true;
        }
    }

    public bool InRange(float targetX)
    {
        return Mathf.Abs(transform.position.x - targetX) <= AttackRange;
    }

    public bool IsAlive => this != null && currentHp > 0f && gameObject.activeInHierarchy;

    public void TakeDamage(float amount)
    {
        if (towerType == TowerType.MainHouse)
            isAwake = true;

        currentHp = Mathf.Max(0f, currentHp - amount);
        if (currentHp <= 0f)
        {
            GameEvents.TriggerTowerDestroyed(this);
            gameObject.SetActive(false);
        }
    }
}
