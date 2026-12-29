using UnityEditor;
using UnityEngine;

[CustomEditor(typeof(LevelManager))]
public class LevelManagerEditor : Editor
{
    public override void OnInspectorGUI()
    {
        DrawDefaultInspector();

        EditorGUILayout.Space(8f);
        LevelManager manager = (LevelManager)target;

        if (GUILayout.Button("Open in Level JSON Editor", GUILayout.Height(28f)))
            LevelJsonEditorWindow.OpenForAssetOrPath(manager.overrideLevelJson, manager.levelResourcePath);
    }
}
