using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

public class LevelJsonEditorWindow : EditorWindow
{
    const string LevelsFolder = "Assets/_Project/Resources/Levels";
    const string ResourcesPrefix = "Assets/_Project/Resources/";

    static readonly string[] TriggerTypes =
    {
        "Time",
        "StepTowerHpBelow",
        "OnStepTowerDestroyed",
        "MainTowerHpBelow"
    };

    readonly List<string> filePaths = new();
    readonly List<string> fileNames = new();
    readonly List<string> knownUnitIds = new();

    int selectedIndex = -1;
    string currentPath;
    LevelData data;
    Vector2 scrollPos;

    bool foldInfo = true;
    bool foldDeck = true;
    bool foldTowers = true;
    bool foldWaves = true;
    bool foldBot = true;
    bool foldRewards = true;

    [MenuItem("Food Clash/Level JSON Editor")]
    public static void OpenWindow()
    {
        LevelJsonEditorWindow window = GetWindow<LevelJsonEditorWindow>("Level JSON Editor");
        window.minSize = new Vector2(540f, 480f);
        window.Show();
    }

    public static void OpenForAssetOrPath(TextAsset overrideAsset, string resourcePath)
    {
        LevelJsonEditorWindow window = GetWindow<LevelJsonEditorWindow>("Level JSON Editor");
        window.minSize = new Vector2(540f, 480f);
        window.Show();

        string targetAssetPath = null;
        if (overrideAsset != null)
            targetAssetPath = AssetDatabase.GetAssetPath(overrideAsset);
        else if (!string.IsNullOrEmpty(resourcePath))
            targetAssetPath = ResourcesPrefix + resourcePath + ".json";

        if (window.ConfirmDiscardIfDirty())
            window.RefreshFileList(targetAssetPath);
    }

    void OnEnable()
    {
        saveChangesMessage = "You have unsaved changes to the current level JSON. Save before closing?";
        RefreshFileList(currentPath);
    }

    void OnFocus()
    {
        RefreshKnownUnitIds();
    }

    public override void SaveChanges()
    {
        SaveCurrentFile();
        base.SaveChanges();
    }

    void RefreshFileList(string preferAssetPath)
    {
        filePaths.Clear();
        fileNames.Clear();

        if (Directory.Exists(LevelsFolder))
        {
            string[] files = Directory.GetFiles(LevelsFolder, "*.json", SearchOption.TopDirectoryOnly);
            Array.Sort(files, StringComparer.OrdinalIgnoreCase);
            foreach (string rawPath in files)
            {
                string normalized = rawPath.Replace('\\', '/');
                filePaths.Add(normalized);
                fileNames.Add(Path.GetFileNameWithoutExtension(normalized));
            }
        }

        if (filePaths.Count == 0)
        {
            selectedIndex = -1;
            currentPath = null;
            data = null;
            hasUnsavedChanges = false;
            return;
        }

        int targetIndex = 0;
        if (!string.IsNullOrEmpty(preferAssetPath))
        {
            string normalizedPrefer = preferAssetPath.Replace('\\', '/');
            int found = filePaths.FindIndex(p => string.Equals(p, normalizedPrefer, StringComparison.OrdinalIgnoreCase));
            if (found >= 0)
                targetIndex = found;
        }

        LoadFileAtIndex(targetIndex);
    }

    bool ConfirmDiscardIfDirty()
    {
        if (!hasUnsavedChanges)
            return true;

        int choice = EditorUtility.DisplayDialogComplex(
            "Unsaved Level Changes",
            "Save changes to " + Path.GetFileName(currentPath) + " before continuing?",
            "Save",
            "Cancel",
            "Discard");

        if (choice == 1)
            return false;

        if (choice == 0)
            SaveCurrentFile();

        return true;
    }

    void LoadFileAtIndex(int index)
    {
        if (index < 0 || index >= filePaths.Count)
            return;

        selectedIndex = index;
        currentPath = filePaths[index];

        string json = File.ReadAllText(currentPath, Encoding.UTF8);
        data = JsonUtility.FromJson<LevelData>(json);
        if (data == null)
            data = new LevelData();

        EnsureInitialized(data);
        RefreshKnownUnitIds();
        hasUnsavedChanges = false;
        GUI.FocusControl(null);
    }

    static void EnsureInitialized(LevelData level)
    {
        if (level.playerDeck == null)
            level.playerDeck = new List<string>();
        if (level.towers == null)
            level.towers = new TowerConfig();
        if (level.waves == null)
            level.waves = new List<WaveData>();
        if (level.botAI == null)
            level.botAI = new BotAIConfig();
        if (level.botAI.deck == null)
            level.botAI.deck = new List<string>();
        if (level.rewards == null)
            level.rewards = new RewardConfig();
    }

    void SaveCurrentFile()
    {
        if (data == null || string.IsNullOrEmpty(currentPath))
            return;

        string json = JsonUtility.ToJson(data, true);
        File.WriteAllText(currentPath, json, new UTF8Encoding(false));
        AssetDatabase.Refresh();
        hasUnsavedChanges = false;
    }

    void CreateNewLevel()
    {
        if (!ConfirmDiscardIfDirty())
            return;

        if (!Directory.Exists(LevelsFolder))
            Directory.CreateDirectory(LevelsFolder);

        string savePath = EditorUtility.SaveFilePanelInProject(
            "Create Level JSON",
            "CH1_04",
            "json",
            "Choose a filename for the new level JSON",
            LevelsFolder);

        if (string.IsNullOrEmpty(savePath))
            return;

        string id = Path.GetFileNameWithoutExtension(savePath);
        LevelData newLevel = new LevelData
        {
            schemaVersion = 1,
            levelId = id,
            chapter = 1,
            stage = 1,
            name = id,
            description = "",
            recommendedPlayerLevel = 1,
            matchDuration = 120f,
            suddenDeathDuration = 60f,
            doubleEnergyAt = 60f,
            towers = new TowerConfig
            {
                enemyLevel = 1,
                stepTowerHpMult = 1f,
                mainTowerHpMult = 1f,
                mainStartAwake = false
            },
            botAI = new BotAIConfig
            {
                enabled = false,
                cardLevel = 1,
                energyRegenMult = 1f,
                thinkInterval = 1.5f,
                pushThreshold = 8f,
                clusterSpellMin = 4
            },
            rewards = new RewardConfig
            {
                gold = 100,
                firstClearGems = 10,
                unlockCardId = ""
            }
        };

        string json = JsonUtility.ToJson(newLevel, true);
        File.WriteAllText(savePath, json, new UTF8Encoding(false));
        AssetDatabase.Refresh();
        RefreshFileList(savePath);
    }

    void ApplyCurrentLevelToScene()
    {
        if (string.IsNullOrEmpty(currentPath))
            return;

        LevelManager manager = FindFirstObjectByType<LevelManager>();
        if (manager == null)
        {
            EditorUtility.DisplayDialog(
                "LevelManager Not Found",
                "Open a scene containing a LevelManager component first.",
                "OK");
            return;
        }

        Undo.RecordObject(manager, "Assign Level to LevelManager");

        if (currentPath.StartsWith(ResourcesPrefix, StringComparison.OrdinalIgnoreCase))
        {
            string rel = currentPath.Substring(ResourcesPrefix.Length);
            if (rel.EndsWith(".json", StringComparison.OrdinalIgnoreCase))
                rel = rel.Substring(0, rel.Length - 5);

            manager.levelResourcePath = rel;
            manager.overrideLevelJson = null;
        }
        else
        {
            manager.overrideLevelJson = AssetDatabase.LoadAssetAtPath<TextAsset>(currentPath);
        }

        EditorUtility.SetDirty(manager);
        EditorSceneManager.MarkSceneDirty(manager.gameObject.scene);
        Selection.activeObject = manager.gameObject;
    }

    void RefreshKnownUnitIds()
    {
        knownUnitIds.Clear();
        HashSet<string> ids = new HashSet<string>(StringComparer.Ordinal);
        LevelManager manager = FindFirstObjectByType<LevelManager>();
        if (manager != null && manager.unitCatalog != null)
        {
            foreach (LevelManager.UnitIdMapping entry in manager.unitCatalog)
            {
                if (!string.IsNullOrEmpty(entry.unitId))
                    ids.Add(entry.unitId);
            }
        }

        if (data != null)
        {
            if (data.playerDeck != null)
            {
                foreach (string id in data.playerDeck)
                    if (!string.IsNullOrEmpty(id)) ids.Add(id);
            }
            if (data.waves != null)
            {
                foreach (WaveData w in data.waves)
                    if (w != null && !string.IsNullOrEmpty(w.unitId)) ids.Add(w.unitId);
            }
            if (data.botAI != null && data.botAI.deck != null)
            {
                foreach (string id in data.botAI.deck)
                    if (!string.IsNullOrEmpty(id)) ids.Add(id);
            }
        }

        knownUnitIds.AddRange(ids);
        knownUnitIds.Sort(StringComparer.OrdinalIgnoreCase);
    }

    void OnGUI()
    {
        DrawToolbar();

        if (data == null)
        {
            EditorGUILayout.HelpBox("No level JSON files found in " + LevelsFolder, MessageType.Info);
            return;
        }

        scrollPos = EditorGUILayout.BeginScrollView(scrollPos);
        EditorGUI.BeginChangeCheck();

        DrawInfoSection();
        DrawStringListSection("Player Deck", ref foldDeck, data.playerDeck, knownUnitIds);
        DrawTowersSection();
        DrawWavesSection(knownUnitIds);
        DrawBotSection(knownUnitIds);
        DrawRewardsSection();

        if (EditorGUI.EndChangeCheck())
            hasUnsavedChanges = true;

        EditorGUILayout.Space(12f);
        EditorGUILayout.EndScrollView();
    }

    void DrawToolbar()
    {
        EditorGUILayout.BeginHorizontal(EditorStyles.toolbar);

        if (fileNames.Count > 0)
        {
            int nextIndex = EditorGUILayout.Popup(selectedIndex, fileNames.ToArray(), EditorStyles.toolbarPopup, GUILayout.MinWidth(130f));
            if (nextIndex != selectedIndex && ConfirmDiscardIfDirty())
                LoadFileAtIndex(nextIndex);
        }
        else
        {
            GUILayout.Label("No Levels", EditorStyles.toolbarButton, GUILayout.Width(100f));
        }

        if (GUILayout.Button("Reload", EditorStyles.toolbarButton, GUILayout.Width(58f)))
        {
            if (ConfirmDiscardIfDirty())
                RefreshFileList(currentPath);
        }

        if (GUILayout.Button("New", EditorStyles.toolbarButton, GUILayout.Width(44f)))
            CreateNewLevel();

        GUILayout.FlexibleSpace();

        if (GUILayout.Button("Use in Scene", EditorStyles.toolbarButton, GUILayout.Width(92f)))
            ApplyCurrentLevelToScene();

        GUI.enabled = data != null;
        string saveLabel = hasUnsavedChanges ? "Save *" : "Save";
        if (GUILayout.Button(saveLabel, EditorStyles.toolbarButton, GUILayout.Width(64f)))
            SaveCurrentFile();
        GUI.enabled = true;

        EditorGUILayout.EndHorizontal();

        if (!string.IsNullOrEmpty(currentPath))
        {
            EditorGUILayout.BeginHorizontal();
            EditorGUILayout.LabelField(currentPath, EditorStyles.miniLabel);
            if (GUILayout.Button("Ping", EditorStyles.miniButton, GUILayout.Width(42f)))
            {
                UnityEngine.Object asset = AssetDatabase.LoadAssetAtPath<TextAsset>(currentPath);
                if (asset != null)
                    EditorGUIUtility.PingObject(asset);
            }
            EditorGUILayout.EndHorizontal();
        }
    }

    void DrawInfoSection()
    {
        foldInfo = EditorGUILayout.BeginFoldoutHeaderGroup(foldInfo, "Info & Match");
        if (foldInfo)
        {
            EditorGUILayout.BeginVertical(EditorStyles.helpBox);
            data.schemaVersion = EditorGUILayout.IntField("Schema Version", data.schemaVersion);
            data.levelId = EditorGUILayout.TextField("Level ID", data.levelId);

            EditorGUILayout.BeginHorizontal();
            data.chapter = EditorGUILayout.IntField("Chapter", data.chapter);
            data.stage = EditorGUILayout.IntField("Stage", data.stage);
            EditorGUILayout.EndHorizontal();

            data.name = EditorGUILayout.TextField("Name", data.name);
            EditorGUILayout.LabelField("Description");
            data.description = EditorGUILayout.TextArea(data.description, GUILayout.MinHeight(40f));

            data.recommendedPlayerLevel = EditorGUILayout.IntField("Recommended Player Level", data.recommendedPlayerLevel);
            data.matchDuration = EditorGUILayout.FloatField("Match Duration (s)", data.matchDuration);
            data.suddenDeathDuration = EditorGUILayout.FloatField("Sudden Death Duration (s)", data.suddenDeathDuration);
            data.doubleEnergyAt = EditorGUILayout.FloatField("Double Energy At (s left)", data.doubleEnergyAt);
            EditorGUILayout.EndVertical();
        }
        EditorGUILayout.EndFoldoutHeaderGroup();
    }

    void DrawStringListSection(string title, ref bool foldout, List<string> list, List<string> knownUnitIds)
    {
        foldout = EditorGUILayout.BeginFoldoutHeaderGroup(foldout, title + " (" + list.Count + ")");
        if (foldout)
        {
            EditorGUILayout.BeginVertical(EditorStyles.helpBox);
            int removeIndex = -1;
            for (int i = 0; i < list.Count; i++)
            {
                EditorGUILayout.BeginHorizontal();
                list[i] = DrawUnitIdField("Card " + (i + 1), list[i], knownUnitIds);
                if (GUILayout.Button("X", GUILayout.Width(24f)))
                    removeIndex = i;
                EditorGUILayout.EndHorizontal();
            }

            if (removeIndex >= 0)
            {
                list.RemoveAt(removeIndex);
                hasUnsavedChanges = true;
            }

            if (GUILayout.Button("+ Add Card", GUILayout.Width(100f)))
            {
                list.Add(knownUnitIds.Count > 0 ? knownUnitIds[0] : "");
                hasUnsavedChanges = true;
            }
            EditorGUILayout.EndVertical();
        }
        EditorGUILayout.EndFoldoutHeaderGroup();
    }

    void DrawTowersSection()
    {
        foldTowers = EditorGUILayout.BeginFoldoutHeaderGroup(foldTowers, "Towers");
        if (foldTowers)
        {
            EditorGUILayout.BeginVertical(EditorStyles.helpBox);
            data.towers.enemyLevel = EditorGUILayout.IntField("Enemy Level", data.towers.enemyLevel);
            data.towers.stepTowerHpMult = EditorGUILayout.FloatField("Step Tower HP Mult", data.towers.stepTowerHpMult);
            data.towers.mainTowerHpMult = EditorGUILayout.FloatField("Main Tower HP Mult", data.towers.mainTowerHpMult);
            data.towers.mainStartAwake = EditorGUILayout.Toggle("Main Start Awake", data.towers.mainStartAwake);
            EditorGUILayout.EndVertical();
        }
        EditorGUILayout.EndFoldoutHeaderGroup();
    }

    void DrawWavesSection(List<string> knownUnitIds)
    {
        foldWaves = EditorGUILayout.BeginFoldoutHeaderGroup(foldWaves, "Waves (" + data.waves.Count + ")");
        if (foldWaves)
        {
            EditorGUILayout.BeginVertical(EditorStyles.helpBox);
            int removeIndex = -1;
            int duplicateIndex = -1;
            int moveUpIndex = -1;
            int moveDownIndex = -1;

            for (int i = 0; i < data.waves.Count; i++)
            {
                WaveData w = data.waves[i];
                if (w == null)
                {
                    w = new WaveData();
                    data.waves[i] = w;
                }

                EditorGUILayout.BeginVertical("box");
                EditorGUILayout.BeginHorizontal();
                GUILayout.Label("Wave " + (i + 1) + (string.IsNullOrEmpty(w.id) ? "" : " [" + w.id + "]"), EditorStyles.boldLabel);
                GUILayout.FlexibleSpace();

                GUI.enabled = i > 0;
                if (GUILayout.Button("Up", GUILayout.Width(32f)))
                    moveUpIndex = i;
                GUI.enabled = i < data.waves.Count - 1;
                if (GUILayout.Button("Dn", GUILayout.Width(32f)))
                    moveDownIndex = i;
                GUI.enabled = true;

                if (GUILayout.Button("Dup", GUILayout.Width(38f)))
                    duplicateIndex = i;
                if (GUILayout.Button("X", GUILayout.Width(24f)))
                    removeIndex = i;
                EditorGUILayout.EndHorizontal();

                w.id = EditorGUILayout.TextField("ID", w.id);
                w.triggerType = DrawTriggerTypePopup(w.triggerType);
                w.triggerValue = EditorGUILayout.FloatField(GetTriggerValueLabel(w.triggerType), w.triggerValue);
                w.unitId = DrawUnitIdField("Unit ID", w.unitId, knownUnitIds);

                EditorGUILayout.BeginHorizontal();
                w.unitLevel = EditorGUILayout.IntField("Unit Level", w.unitLevel);
                w.count = EditorGUILayout.IntField("Count", w.count);
                EditorGUILayout.EndHorizontal();

                w.spawnInterval = EditorGUILayout.FloatField("Spawn Interval (s)", w.spawnInterval);

                EditorGUILayout.BeginHorizontal();
                w.repeatEvery = EditorGUILayout.FloatField("Repeat Every (s)", w.repeatEvery);
                w.repeatCount = EditorGUILayout.IntField("Repeat Count", w.repeatCount);
                EditorGUILayout.EndHorizontal();

                w.note = EditorGUILayout.TextField("Note", w.note);
                EditorGUILayout.EndVertical();
            }

            if (moveUpIndex > 0)
            {
                WaveData temp = data.waves[moveUpIndex];
                data.waves[moveUpIndex] = data.waves[moveUpIndex - 1];
                data.waves[moveUpIndex - 1] = temp;
                hasUnsavedChanges = true;
            }
            else if (moveDownIndex >= 0 && moveDownIndex < data.waves.Count - 1)
            {
                WaveData temp = data.waves[moveDownIndex];
                data.waves[moveDownIndex] = data.waves[moveDownIndex + 1];
                data.waves[moveDownIndex + 1] = temp;
                hasUnsavedChanges = true;
            }
            else if (duplicateIndex >= 0)
            {
                WaveData src = data.waves[duplicateIndex];
                WaveData copy = new WaveData
                {
                    id = "w" + (data.waves.Count + 1),
                    triggerType = src.triggerType,
                    triggerValue = src.triggerValue,
                    unitId = src.unitId,
                    unitLevel = src.unitLevel,
                    count = src.count,
                    spawnInterval = src.spawnInterval,
                    repeatEvery = src.repeatEvery,
                    repeatCount = src.repeatCount,
                    note = src.note
                };
                data.waves.Insert(duplicateIndex + 1, copy);
                hasUnsavedChanges = true;
            }
            else if (removeIndex >= 0)
            {
                data.waves.RemoveAt(removeIndex);
                hasUnsavedChanges = true;
            }

            if (GUILayout.Button("+ Add Wave", GUILayout.Width(100f)))
            {
                data.waves.Add(new WaveData
                {
                    id = "w" + (data.waves.Count + 1),
                    triggerType = "Time",
                    triggerValue = 5f,
                    unitId = knownUnitIds.Count > 0 ? knownUnitIds[0] : "green_shroom",
                    unitLevel = 1,
                    count = 1,
                    spawnInterval = 1f,
                    repeatEvery = 0f,
                    repeatCount = 1,
                    note = ""
                });
                hasUnsavedChanges = true;
            }

            EditorGUILayout.EndVertical();
        }
        EditorGUILayout.EndFoldoutHeaderGroup();
    }

    void DrawBotSection(List<string> knownUnitIds)
    {
        foldBot = EditorGUILayout.BeginFoldoutHeaderGroup(foldBot, "Bot AI");
        if (foldBot)
        {
            EditorGUILayout.BeginVertical(EditorStyles.helpBox);
            data.botAI.enabled = EditorGUILayout.Toggle("Enabled", data.botAI.enabled);
            data.botAI.cardLevel = EditorGUILayout.IntField("Card Level", data.botAI.cardLevel);
            data.botAI.energyRegenMult = EditorGUILayout.FloatField("Energy Regen Mult", data.botAI.energyRegenMult);
            data.botAI.thinkInterval = EditorGUILayout.FloatField("Think Interval (s)", data.botAI.thinkInterval);
            data.botAI.pushThreshold = EditorGUILayout.FloatField("Push Threshold", data.botAI.pushThreshold);
            data.botAI.clusterSpellMin = EditorGUILayout.IntField("Cluster Spell Min", data.botAI.clusterSpellMin);

            EditorGUILayout.Space(4f);
            EditorGUILayout.LabelField("Bot Deck (" + data.botAI.deck.Count + ")", EditorStyles.boldLabel);

            int removeIndex = -1;
            for (int i = 0; i < data.botAI.deck.Count; i++)
            {
                EditorGUILayout.BeginHorizontal();
                data.botAI.deck[i] = DrawUnitIdField("Card " + (i + 1), data.botAI.deck[i], knownUnitIds);
                if (GUILayout.Button("X", GUILayout.Width(24f)))
                    removeIndex = i;
                EditorGUILayout.EndHorizontal();
            }

            if (removeIndex >= 0)
            {
                data.botAI.deck.RemoveAt(removeIndex);
                hasUnsavedChanges = true;
            }

            if (GUILayout.Button("+ Add Bot Card", GUILayout.Width(115f)))
            {
                data.botAI.deck.Add(knownUnitIds.Count > 0 ? knownUnitIds[0] : "");
                hasUnsavedChanges = true;
            }
            EditorGUILayout.EndVertical();
        }
        EditorGUILayout.EndFoldoutHeaderGroup();
    }

    void DrawRewardsSection()
    {
        foldRewards = EditorGUILayout.BeginFoldoutHeaderGroup(foldRewards, "Rewards");
        if (foldRewards)
        {
            EditorGUILayout.BeginVertical(EditorStyles.helpBox);
            data.rewards.gold = EditorGUILayout.IntField("Gold", data.rewards.gold);
            data.rewards.firstClearGems = EditorGUILayout.IntField("First Clear Gems", data.rewards.firstClearGems);
            data.rewards.unlockCardId = EditorGUILayout.TextField("Unlock Card ID", data.rewards.unlockCardId);
            EditorGUILayout.EndVertical();
        }
        EditorGUILayout.EndFoldoutHeaderGroup();
    }

    static string DrawTriggerTypePopup(string current)
    {
        int idx = Array.IndexOf(TriggerTypes, current);
        if (idx >= 0)
        {
            int next = EditorGUILayout.Popup("Trigger Type", idx, TriggerTypes);
            return TriggerTypes[next];
        }

        string[] options = new string[TriggerTypes.Length + 1];
        Array.Copy(TriggerTypes, options, TriggerTypes.Length);
        options[TriggerTypes.Length] = string.IsNullOrEmpty(current) ? "Time" : current;

        int selected = EditorGUILayout.Popup("Trigger Type", TriggerTypes.Length, options);
        return options[selected];
    }

    static string GetTriggerValueLabel(string triggerType)
    {
        if (triggerType == "Time")
            return "Trigger Time (s)";
        if (triggerType == "StepTowerHpBelow" || triggerType == "MainTowerHpBelow")
            return "HP Threshold (%)";
        return "Trigger Value";
    }

    string DrawUnitIdField(string label, string currentValue, List<string> knownUnitIds)
    {
        EditorGUILayout.BeginHorizontal();
        string updated = EditorGUILayout.TextField(label, currentValue);

        if (knownUnitIds != null && knownUnitIds.Count > 0)
        {
            int currentIdx = knownUnitIds.IndexOf(updated);
            int picked = EditorGUILayout.Popup(currentIdx, knownUnitIds.ToArray(), GUILayout.Width(110f));
            if (picked >= 0 && picked != currentIdx)
                updated = knownUnitIds[picked];
        }

        EditorGUILayout.EndHorizontal();
        return updated;
    }
}
