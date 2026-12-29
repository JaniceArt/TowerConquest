using UnityEngine;

public class BattleTimer : MonoBehaviour
{
    static BattleTimer _instance;
    public static BattleTimer Instance
    {
        get
        {
            if (_instance == null)
            {
                _instance = FindFirstObjectByType<BattleTimer>();
                if (_instance == null)
                {
                    GameObject go = new GameObject("BattleTimer");
                    _instance = go.AddComponent<BattleTimer>();
                }
            }
            return _instance;
        }
    }

    public float matchDuration = 120f;
    public float suddenDeathDuration = 60f;
    public float doubleEnergyAt = 60f;

    float remainingTime;
    bool isSuddenDeath;
    bool isGameOver;
    string resultMessage = "";

    int leftTowersDestroyed;
    int rightTowersDestroyed;

    public bool IsGameOver => isGameOver;
    public float RemainingTime => remainingTime;
    public bool IsSuddenDeath => isSuddenDeath;
    public int LeftCrowns => rightTowersDestroyed;
    public int RightCrowns => leftTowersDestroyed;
    public string ResultMessage => resultMessage;

    void Awake()
    {
        if (_instance == null)
            _instance = this;

        remainingTime = matchDuration;
    }

    public void Configure(float duration, float suddenDuration, float doubleAt)
    {
        if (duration > 0f)
            matchDuration = duration;
        if (suddenDuration > 0f)
            suddenDeathDuration = suddenDuration;
        if (doubleAt >= 0f)
            doubleEnergyAt = doubleAt;
        remainingTime = matchDuration;
    }

    void OnEnable()
    {
        GameEvents.OnTowerDestroyed += HandleTowerDestroyed;
    }

    void OnDisable()
    {
        GameEvents.OnTowerDestroyed -= HandleTowerDestroyed;
    }

    void Update()
    {
        if (isGameOver) return;

        remainingTime -= Time.deltaTime;

        if (remainingTime <= doubleEnergyAt || isSuddenDeath)
        {
            if (EnergySystem.Instance != null)
                EnergySystem.Instance.isDoubleRate = true;
        }

        if (remainingTime <= 0f)
        {
            remainingTime = 0f;
            if (!isSuddenDeath)
            {
                if (rightTowersDestroyed > leftTowersDestroyed)
                {
                    EndMatch("VICTORY");
                }
                else if (leftTowersDestroyed > rightTowersDestroyed)
                {
                    EndMatch("DEFEAT");
                }
                else
                {
                    isSuddenDeath = true;
                    remainingTime = suddenDeathDuration;
                }
            }
            else
            {
                if (rightTowersDestroyed > leftTowersDestroyed)
                    EndMatch("VICTORY");
                else if (leftTowersDestroyed > rightTowersDestroyed)
                    EndMatch("DEFEAT");
                else
                    EndMatch("DRAW");
            }
        }
    }

    void HandleTowerDestroyed(Tower t)
    {
        if (isGameOver || t == null) return;

        if (t.team == TeamSide.Left)
            leftTowersDestroyed++;
        else
            rightTowersDestroyed++;

        if (t.towerType == TowerType.MainHouse)
        {
            EndMatch(t.team == TeamSide.Right ? "VICTORY" : "DEFEAT");
        }
        else if (isSuddenDeath)
        {
            EndMatch(t.team == TeamSide.Right ? "VICTORY" : "DEFEAT");
        }
    }

    void EndMatch(string result)
    {
        isGameOver = true;
        resultMessage = result;
    }
}
