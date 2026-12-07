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

    public event Action OnHandChanged;

    float enemyTimer;

    void Awake()
    {
        Instance = this;
        InitDeck();
    }

    public void SetDeck(List<UnitStats> newDeck)
    {
        if (newDeck == null || newDeck.Count == 0) return;
        deck = new List<UnitStats>(newDeck);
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

        OnHandChanged?.Invoke();
    }

    void Update()
    {
        if (BattleTimer.Instance != null && BattleTimer.Instance.IsGameOver)
            return;

        HandleInput();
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

        OnHandChanged?.Invoke();
    }

    public void Spawn(TeamSide team, UnitStats stats)
    {
        if (stats == null || unitPrefab == null) return;

        float houseEdge = MapConfig.ToUnity(MapConfig.MainHouseDiam * 0.5f);
        float baseX = team == TeamSide.Left
            ? -MapConfig.MainHouseX + houseEdge
            :  MapConfig.MainHouseX - houseEdge;

        float dir = team == TeamSide.Left ? 1f : -1f;
        int count = stats.spawnCount > 0 ? stats.spawnCount : 1;
        float spacing = 0.45f;

        for (int i = 0; i < count; i++)
        {
            float x = baseX - dir * i * spacing;
            GameObject go = Instantiate(unitPrefab, new Vector3(x, 0f, 0f), Quaternion.identity);
            Unit unit = go.GetComponent<Unit>();
            unit.Init(stats, team);
        }
    }
}
