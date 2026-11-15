using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

public class UnitSpawner : MonoBehaviour
{
    public static UnitSpawner Instance { get; private set; }

    [SerializeField] GameObject unitPrefab;
    [SerializeField] UnitStats playerUnitStats;
    [SerializeField] UnitStats enemyUnitStats;
    [SerializeField] float enemySpawnInterval = 4f;
    [SerializeField] List<UnitStats> deck = new();

    readonly List<UnitStats> hand = new();
    readonly Queue<UnitStats> drawQueue = new();

    public IReadOnlyList<UnitStats> Hand => hand;
    public UnitStats NextCard => drawQueue.Count > 0 ? drawQueue.Peek() : null;

    float enemyTimer;

    void Awake()
    {
        Instance = this;
        InitDeck();
    }

    void InitDeck()
    {
        hand.Clear();
        drawQueue.Clear();

        if (deck == null || deck.Count == 0)
        {
            if (playerUnitStats != null)
                deck = new List<UnitStats> { playerUnitStats };
        }

        List<UnitStats> pool = new List<UnitStats>(deck);
        while (hand.Count < 3 && pool.Count > 0)
        {
            hand.Add(pool[0]);
            pool.RemoveAt(0);
        }

        foreach (UnitStats s in pool)
            drawQueue.Enqueue(s);
    }

    void Update()
    {
        if (BattleTimer.Instance != null && BattleTimer.Instance.IsGameOver)
            return;

        HandleInput();

        enemyTimer += Time.deltaTime;
        if (enemyTimer >= enemySpawnInterval)
        {
            enemyTimer = 0f;
            Spawn(TeamSide.Right, enemyUnitStats);
        }
    }

    void HandleInput()
    {
        if (Keyboard.current == null) return;

        if (Keyboard.current.digit1Key.wasPressedThisFrame || Keyboard.current.spaceKey.wasPressedThisFrame)
            PlayCard(0);
        else if (Keyboard.current.digit2Key.wasPressedThisFrame)
            PlayCard(1);
        else if (Keyboard.current.digit3Key.wasPressedThisFrame)
            PlayCard(2);
    }

    public void PlayCard(int slotIndex)
    {
        if (slotIndex < 0 || slotIndex >= hand.Count) return;

        UnitStats card = hand[slotIndex];
        if (card == null) return;

        float cost = card.manaCost > 0 ? card.manaCost : 3f;
        if (EnergySystem.Instance != null && !EnergySystem.Instance.TrySpend(cost))
            return;

        Spawn(TeamSide.Left, card);

        if (drawQueue.Count > 0)
        {
            UnitStats next = drawQueue.Dequeue();
            drawQueue.Enqueue(card);
            hand[slotIndex] = next;
        }
    }

    public void Spawn(TeamSide team, UnitStats stats)
    {
        if (stats == null || unitPrefab == null) return;

        float houseEdge = MapConfig.ToUnity(MapConfig.MainHouseDiam * 0.5f);
        float x = team == TeamSide.Left
            ? -MapConfig.MainHouseX + houseEdge
            :  MapConfig.MainHouseX - houseEdge;

        GameObject go = Instantiate(unitPrefab, new Vector3(x, 0f, 0f), Quaternion.identity);
        Unit unit = go.GetComponent<Unit>();
        unit.Init(stats, team);
    }

    void OnGUI()
    {
        if (BattleTimer.Instance != null && BattleTimer.Instance.IsGameOver)
            return;

        float currentEnergy = EnergySystem.Instance != null ? EnergySystem.Instance.CurrentEnergy : 0f;
        float cardWidth = 140f;
        float cardHeight = 65f;
        float startX = (Screen.width - (3 * cardWidth + 20f + 110f)) * 0.5f;
        float startY = Screen.height - cardHeight - 20f;

        for (int i = 0; i < hand.Count; i++)
        {
            UnitStats card = hand[i];
            if (card == null) continue;

            float cost = card.manaCost > 0 ? card.manaCost : 3f;
            bool canAfford = currentEnergy >= cost;

            Rect rect = new Rect(startX + i * (cardWidth + 10f), startY, cardWidth, cardHeight);

            Color prevColor = GUI.color;
            GUI.color = canAfford ? Color.white : new Color(0.6f, 0.6f, 0.6f, 0.8f);

            string title = string.IsNullOrEmpty(card.unitName) ? card.name : card.unitName;
            string label = $"[{i + 1}] {title}\nCost: {cost:F0} | HP: {card.maxHp:F0}";

            if (GUI.Button(rect, label))
                PlayCard(i);

            GUI.color = prevColor;
        }

        if (NextCard != null)
        {
            Rect nextRect = new Rect(startX + 3 * (cardWidth + 10f) + 10f, startY + 10f, 95f, cardHeight - 10f);
            string nextTitle = string.IsNullOrEmpty(NextCard.unitName) ? NextCard.name : NextCard.unitName;
            float nextCost = NextCard.manaCost > 0 ? NextCard.manaCost : 3f;
            GUI.Box(nextRect, $"NEXT\n{nextTitle}\n({nextCost:F0})");
        }
    }
}
