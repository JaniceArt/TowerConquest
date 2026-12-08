using UnityEngine;

[RequireComponent(typeof(SpriteRenderer))]
public class Unit : MonoBehaviour, IDamageable
{
    public UnitStats stats;
    public TeamSide team;

    public enum State { Moving, Attacking }

    float currentHp;
    SpriteRenderer sr;
    Animator anim;
    State state = State.Moving;
    IDamageable target;
    float attackTimer;
    bool isDying;

    public TeamSide Team => team;
    public Vector3 Position => transform.position;
    public float Radius => stats != null ? stats.placeholderSize.x * 0.5f : 0.5f;
    public bool IsAlive => this != null && currentHp > 0f;
    public float CurrentHp => currentHp;
    public State CurrentState => state;

    float AttackRange => stats == null ? 0.5f : (stats.attackRangeDoc >= 10f ? MapConfig.ToUnity(stats.attackRangeDoc) : stats.attackRangeDoc);
    float AttackCooldown => (stats != null && stats.attackCooldown > 0f) ? stats.attackCooldown : 1f;

    void Awake()
    {
        sr = GetComponent<SpriteRenderer>();
        anim = GetComponent<Animator>();
    }

    public void Init(UnitStats unitStats, TeamSide unitTeam)
    {
        stats = unitStats;
        team = unitTeam;
        currentHp = stats.maxHp;

        float groundY = MapConfig.GroundY;
        float flyOffset = stats.unitType == UnitType.Flying ? 1.7f : 0f;
        if (stats.animatorController != null)
        {
            if (anim == null) anim = gameObject.AddComponent<Animator>();
            anim.runtimeAnimatorController = stats.animatorController;
            anim.enabled = true;
            anim.Play("Walk");
            sr.color = Color.white;
            transform.localScale = new Vector3(team == TeamSide.Right ? -1f : 1f, 1f, 1f);
            transform.position = new Vector3(transform.position.x, groundY + flyOffset, 0f);
        }
        else
        {
            if (anim != null) anim.enabled = false;
            sr.color = stats.placeholderColor;
            float sx = stats.placeholderSize.x;
            float sy = stats.placeholderSize.y;
            transform.localScale = new Vector3(team == TeamSide.Right ? -sx : sx, sy, 1f);
            transform.position = new Vector3(transform.position.x, groundY + flyOffset + sy * 0.5f, 0f);
        }

        gameObject.layer = LayerMask.NameToLayer(team == TeamSide.Left ? "TeamLeft" : "TeamRight");

        GameEvents.TriggerUnitSpawned(this);
    }

    void Update()
    {
        if (isDying) return;

        switch (state)
        {
            case State.Moving:
                target = UnitManager.Instance?.FindNearestTarget(this);
                if (IsTargetValid(target) && InAttackRange(target))
                    SetState(State.Attacking);
                else
                    Move();
                break;

            case State.Attacking:
                if (!IsTargetValid(target))
                {
                    target = null;
                    SetState(State.Moving);
                    break;
                }
                if (!InAttackRange(target))
                {
                    SetState(State.Moving);
                    break;
                }
                attackTimer += Time.deltaTime;
                if (attackTimer >= AttackCooldown)
                {
                    attackTimer = 0f;
                    PerformAttack();
                }
                break;
        }
    }

    void PerformAttack()
    {
        if (!IsTargetValid(target) || stats == null) return;

        if (stats.projectileSprite != null)
        {
            float dir = team == TeamSide.Left ? 1f : -1f;
            Vector3 offset = new Vector3(stats.projectileSpawnOffset.x * dir, stats.projectileSpawnOffset.y, 0f);
            Projectile.Spawn(transform.position + offset, target, team, stats);
            return;
        }

        if (stats.splashRadius > 0f && UnitManager.Instance != null)
        {
            UnitManager.Instance.DealAreaDamage(team, target.Position.x, stats.splashRadius, stats.damage, stats.damage);
            return;
        }

        target.TakeDamage(stats.damage);
    }

    void Move()
    {
        float dir = team == TeamSide.Left ? 1f : -1f;
        transform.position += Vector3.right * dir * stats.moveSpeed * Time.deltaTime;
    }

    bool IsTargetValid(IDamageable t)
    {
        return t is MonoBehaviour mb && mb != null && t.IsAlive;
    }

    bool InAttackRange(IDamageable t)
    {
        if (!IsTargetValid(t)) return false;
        float towerPadding = t is Tower ? 0.3f : 0f;
        float dist = Mathf.Abs(transform.position.x - t.Position.x) - (Radius + t.Radius + towerPadding);
        return dist <= AttackRange;
    }

    void SetState(State next)
    {
        if (state == next) return;
        state = next;
        if (state == State.Attacking)
            attackTimer = AttackCooldown;
        if (anim != null && anim.enabled)
            anim.Play(state == State.Attacking ? "Fight" : "Walk");
    }

    public void TakeDamage(float amount)
    {
        if (isDying) return;
        currentHp = Mathf.Max(0f, currentHp - amount);
        GameEvents.TriggerUnitDamageTaken(this, currentHp, stats.maxHp);
        StartCoroutine(DamageFlash());
        if (currentHp <= 0f) Die();
    }

    System.Collections.IEnumerator DamageFlash()
    {
        if (sr != null)
        {
            sr.color = Color.red;
            yield return new WaitForSeconds(0.1f);
            if (sr != null && stats != null)
                sr.color = stats.animatorController != null ? Color.white : stats.placeholderColor;
        }
    }

    void Die()
    {
        if (isDying) return;
        isDying = true;
        GameEvents.TriggerUnitDied(this);
        if (stats != null && stats.deathDamage > 0f && stats.deathRadius > 0f && UnitManager.Instance != null)
            UnitManager.Instance.DealAreaDamage(team, transform.position.x, stats.deathRadius, stats.deathDamage, stats.deathDamage * 0.5f);
        if (anim != null && anim.enabled && anim.runtimeAnimatorController != null)
        {
            anim.Play("Die");
            Destroy(gameObject, 1f);
        }
        else
        {
            Destroy(gameObject);
        }
    }
}
