using UnityEngine;

public class Projectile : MonoBehaviour
{
    TeamSide attackerTeam;
    IDamageable target;
    Vector3 startPos;
    Vector3 endPos;
    float damage;
    float splashRadius;
    float duration;
    float elapsed;
    float arcHeight;
    float spinDir;
    RuntimeAnimatorController hitVfxController;

    public static void Spawn(Vector3 origin, IDamageable target, TeamSide attackerTeam, UnitStats stats)
    {
        if (stats == null || stats.projectileSprite == null || target == null)
            return;

        GameObject go = new GameObject("Projectile_" + stats.unitName);
        go.transform.position = origin;

        SpriteRenderer sr = go.AddComponent<SpriteRenderer>();
        sr.sprite = stats.projectileSprite;
        sr.sortingOrder = 15;

        Projectile proj = go.AddComponent<Projectile>();
        proj.Init(origin, target, attackerTeam, stats);
    }

    void Init(Vector3 origin, IDamageable initialTarget, TeamSide team, UnitStats stats)
    {
        attackerTeam = team;
        target = initialTarget;
        startPos = origin;
        endPos = GetTargetPoint(initialTarget);
        damage = stats.damage;
        splashRadius = stats.splashRadius;
        arcHeight = stats.projectileArcHeight;
        hitVfxController = stats.hitVfxController;
        spinDir = team == TeamSide.Left ? 1f : -1f;

        float speed = stats.projectileSpeed > 0.1f ? stats.projectileSpeed : 12f;
        float dist = Vector3.Distance(startPos, endPos);
        duration = Mathf.Max(0.06f, dist / speed);
        elapsed = 0f;
    }

    void Update()
    {
        if (IsTargetValid(target))
            endPos = GetTargetPoint(target);

        elapsed += Time.deltaTime;
        float progress = Mathf.Clamp01(elapsed / duration);

        Vector3 pos = Vector3.Lerp(startPos, endPos, progress);
        if (arcHeight > 0f)
            pos.y += Mathf.Sin(progress * Mathf.PI) * arcHeight;

        transform.position = pos;

        if (arcHeight > 0.3f)
            transform.Rotate(0f, 0f, -spinDir * 540f * Time.deltaTime);

        if (progress >= 1f)
            Impact();
    }

    void Impact()
    {
        if (splashRadius > 0f && UnitManager.Instance != null)
        {
            UnitManager.Instance.DealAreaDamage(attackerTeam, endPos.x, splashRadius, damage, damage);
        }
        else if (IsTargetValid(target))
        {
            target.TakeDamage(damage);
        }

        if (hitVfxController != null)
        {
            GameObject vfx = new GameObject("HitVFX");
            vfx.transform.position = endPos;
            SpriteRenderer sr = vfx.AddComponent<SpriteRenderer>();
            sr.sortingOrder = 16;
            Animator animator = vfx.AddComponent<Animator>();
            animator.runtimeAnimatorController = hitVfxController;
            Destroy(vfx, 0.3f);
        }

        Destroy(gameObject);
    }

    static bool IsTargetValid(IDamageable t)
    {
        return t is MonoBehaviour mb && mb != null && t.IsAlive;
    }

    static Vector3 GetTargetPoint(IDamageable t)
    {
        if (t is Unit u)
        {
            bool flying = u.stats != null && u.stats.unitType == UnitType.Flying;
            return flying ? u.Position : u.Position + Vector3.up * 0.55f;
        }
        return t.Position + Vector3.up * 0.7f;
    }
}
