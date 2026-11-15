using System;
using UnityEngine;

public class EnergySystem : MonoBehaviour
{
    static EnergySystem _instance;
    public static EnergySystem Instance
    {
        get
        {
            if (_instance == null)
            {
                _instance = FindFirstObjectByType<EnergySystem>();
                if (_instance == null)
                {
                    GameObject go = new GameObject("EnergySystem");
                    _instance = go.AddComponent<EnergySystem>();
                }
            }
            return _instance;
        }
    }

    public float maxEnergy = 10f;
    public float startEnergy = 5f;
    public float regenDuration = 2.4f;
    public bool isDoubleRate;

    float currentEnergy;

    public float CurrentEnergy => currentEnergy;

    public static event Action<float, float> OnEnergyChanged;

    void Awake()
    {
        if (_instance == null)
            _instance = this;

        currentEnergy = startEnergy;
    }

    void Update()
    {
        if (currentEnergy < maxEnergy)
        {
            float rate = isDoubleRate ? 2f : 1f;
            currentEnergy = Mathf.Min(maxEnergy, currentEnergy + (Time.deltaTime * rate) / regenDuration);
            OnEnergyChanged?.Invoke(currentEnergy, maxEnergy);
        }
    }

    public bool TrySpend(float amount)
    {
        if (currentEnergy >= amount)
        {
            currentEnergy -= amount;
            OnEnergyChanged?.Invoke(currentEnergy, maxEnergy);
            return true;
        }
        return false;
    }

    void OnGUI()
    {
        GUIStyle style = new GUIStyle(GUI.skin.label)
        {
            fontSize = 18,
            fontStyle = FontStyle.Bold
        };
        GUI.Label(new Rect(20, 20, 250, 40), $"Energy: {currentEnergy:F1} / {maxEnergy:F0}", style);
    }
}
