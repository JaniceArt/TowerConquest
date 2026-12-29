using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;
using UnityEngine.UI;

public class BattleHUD : MonoBehaviour
{
    [System.Serializable]
    public struct CardSlotUI
    {
        public Button button;
        public Image background;
        public Image icon;
        public Text nameText;
        public Text costText;
        public Image dimOverlay;
    }

    public Text timerText;
    public Text phaseText;
    public Text playerCrownsText;
    public Text enemyCrownsText;
    public Button pauseButton;
    public Text pauseButtonText;
    public Button speedButton;
    public Text speedButtonText;

    public CardSlotUI[] cardSlots;
    public Image nextCardIcon;
    public Text nextCardNameText;
    public Text nextCardCostText;

    public Image energyFill;
    public Text energyText;

    public GameObject resultPanel;
    public Text resultTitleText;
    public Button restartButton;

    bool isPaused;
    float speedMultiplier = 1f;

    void Start()
    {
        if (cardSlots != null)
        {
            for (int i = 0; i < cardSlots.Length; i++)
            {
                int index = i;
                if (cardSlots[i].button != null)
                    cardSlots[i].button.onClick.AddListener(() => OnCardClicked(index));
            }
        }

        if (pauseButton != null)
            pauseButton.onClick.AddListener(TogglePause);

        if (speedButton != null)
            speedButton.onClick.AddListener(ToggleSpeed);

        if (restartButton != null)
            restartButton.onClick.AddListener(RestartMatch);

        if (resultPanel != null)
            resultPanel.SetActive(false);

        if (UnitSpawner.Instance != null)
            UnitSpawner.Instance.OnHandChanged += RefreshHand;

        RefreshHand();
        UpdateControlsText();
    }

    void OnDestroy()
    {
        if (UnitSpawner.Instance != null)
            UnitSpawner.Instance.OnHandChanged -= RefreshHand;

        Time.timeScale = 1f;
    }

    void Update()
    {
        UpdateEnergy();
        UpdateTimerAndResult();
    }

    void UpdateEnergy()
    {
        EnergySystem es = EnergySystem.Instance;
        if (es == null) return;

        float current = es.CurrentEnergy;
        float max = es.maxEnergy > 0f ? es.maxEnergy : 10f;
        float ratio = Mathf.Clamp01(current / max);

        if (energyFill != null)
        {
            RectTransform rt = energyFill.rectTransform;
            rt.anchorMax = new Vector2(ratio, rt.anchorMax.y);
        }

        if (energyText != null)
            energyText.text = Mathf.FloorToInt(current).ToString();

        UnitSpawner spawner = UnitSpawner.Instance;
        if (spawner == null || cardSlots == null) return;

        IReadOnlyList<UnitStats> hand = spawner.Hand;
        for (int i = 0; i < cardSlots.Length; i++)
        {
            if (i >= hand.Count || hand[i] == null) continue;

            float cost = hand[i].manaCost > 0 ? hand[i].manaCost : 3f;
            bool affordable = current >= cost;

            if (cardSlots[i].button != null)
                cardSlots[i].button.interactable = affordable;

            if (cardSlots[i].dimOverlay != null)
                cardSlots[i].dimOverlay.gameObject.SetActive(!affordable);
        }
    }

    void UpdateTimerAndResult()
    {
        BattleTimer bt = BattleTimer.Instance;
        if (bt == null) return;

        float t = Mathf.Max(0f, bt.RemainingTime);
        int min = Mathf.FloorToInt(t / 60f);
        int sec = Mathf.FloorToInt(t % 60f);

        if (timerText != null)
            timerText.text = $"{min}:{sec:00}";

        if (phaseText != null)
        {
            if (bt.IsSuddenDeath)
                phaseText.text = "SUDDEN DEATH x2";
            else if (t <= bt.doubleEnergyAt)
                phaseText.text = "2X ENERGY";
            else
                phaseText.text = "ENERGY x1";
        }

        if (playerCrownsText != null)
            playerCrownsText.text = bt.LeftCrowns.ToString();

        if (enemyCrownsText != null)
            enemyCrownsText.text = bt.RightCrowns.ToString();

        if (bt.IsGameOver && resultPanel != null && !resultPanel.activeSelf)
        {
            resultPanel.SetActive(true);
            if (resultTitleText != null)
                resultTitleText.text = bt.ResultMessage;
        }
    }

    void RefreshHand()
    {
        UnitSpawner spawner = UnitSpawner.Instance;
        if (spawner == null) return;

        IReadOnlyList<UnitStats> hand = spawner.Hand;
        if (cardSlots != null)
        {
            for (int i = 0; i < cardSlots.Length; i++)
            {
                if (i >= hand.Count || hand[i] == null) continue;

                UnitStats card = hand[i];
                string title = string.IsNullOrEmpty(card.unitName) ? card.name : card.unitName;
                float cost = card.manaCost > 0 ? card.manaCost : 3f;

                if (cardSlots[i].nameText != null)
                    cardSlots[i].nameText.text = title;

                if (cardSlots[i].costText != null)
                    cardSlots[i].costText.text = cost.ToString("F0");

                if (cardSlots[i].icon != null)
                {
                    cardSlots[i].icon.sprite = card.cardIcon;
                    cardSlots[i].icon.color = card.cardIcon != null ? Color.white : card.placeholderColor;
                }
            }
        }

        UnitStats next = spawner.NextCard;
        if (next != null)
        {
            string nextTitle = string.IsNullOrEmpty(next.unitName) ? next.name : next.unitName;
            float nextCost = next.manaCost > 0 ? next.manaCost : 3f;

            if (nextCardNameText != null)
                nextCardNameText.text = nextTitle;

            if (nextCardCostText != null)
                nextCardCostText.text = nextCost.ToString("F0");

            if (nextCardIcon != null)
            {
                nextCardIcon.sprite = next.cardIcon;
                nextCardIcon.color = next.cardIcon != null ? Color.white : next.placeholderColor;
            }
        }
        else
        {
            if (nextCardNameText != null)
                nextCardNameText.text = "-";
            if (nextCardCostText != null)
                nextCardCostText.text = "";
            if (nextCardIcon != null)
                nextCardIcon.color = new Color(1f, 1f, 1f, 0.2f);
        }
    }

    void OnCardClicked(int index)
    {
        if (isPaused) return;
        if (BattleTimer.Instance != null && BattleTimer.Instance.IsGameOver) return;
        if (UnitSpawner.Instance != null)
            UnitSpawner.Instance.PlayCard(index);
    }

    void TogglePause()
    {
        isPaused = !isPaused;
        Time.timeScale = isPaused ? 0f : speedMultiplier;
        UpdateControlsText();
    }

    void ToggleSpeed()
    {
        speedMultiplier = speedMultiplier < 1.5f ? 2f : 1f;
        if (!isPaused)
            Time.timeScale = speedMultiplier;
        UpdateControlsText();
    }

    void UpdateControlsText()
    {
        if (pauseButtonText != null)
            pauseButtonText.text = isPaused ? "PLAY" : "PAUSE";

        if (speedButtonText != null)
            speedButtonText.text = speedMultiplier > 1.5f ? "x2" : "x1";
    }

    void RestartMatch()
    {
        Time.timeScale = 1f;
        SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex);
    }
}
