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

    float remainingTime;
    bool isSuddenDeath;
    bool isGameOver;
    string resultMessage = "";

    int leftTowersDestroyed;
    int rightTowersDestroyed;

    public bool IsGameOver => isGameOver;
    public float RemainingTime => remainingTime;
    public bool IsSuddenDeath => isSuddenDeath;

    void Awake()
    {
        if (_instance == null)
            _instance = this;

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

        if (remainingTime <= 60f || isSuddenDeath)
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

    void OnGUI()
    {
        int minutes = Mathf.FloorToInt(Mathf.Max(0f, remainingTime) / 60f);
        int seconds = Mathf.FloorToInt(Mathf.Max(0f, remainingTime) % 60f);

        GUIStyle timerStyle = new GUIStyle(GUI.skin.label)
        {
            fontSize = 20,
            fontStyle = FontStyle.Bold,
            alignment = TextAnchor.MiddleCenter
        };

        float screenMid = Screen.width * 0.5f;
        string timerText = isSuddenDeath
            ? $"SUDDEN DEATH: {minutes:00}:{seconds:00}"
            : (remainingTime <= 60f ? $"2X ENERGY: {minutes:00}:{seconds:00}" : $"{minutes:00}:{seconds:00}");

        GUI.Label(new Rect(screenMid - 150, 15, 300, 35), timerText, timerStyle);

        if (isGameOver)
        {
            GUIStyle resultStyle = new GUIStyle(GUI.skin.label)
            {
                fontSize = 42,
                fontStyle = FontStyle.Bold,
                alignment = TextAnchor.MiddleCenter
            };

            GUI.Label(new Rect(screenMid - 200, Screen.height * 0.4f, 400, 80), resultMessage, resultStyle);
        }
    }
}
