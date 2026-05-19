import pandas as pd
import numpy as np

from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    roc_auc_score, 
    brier_score_loss,
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    classification_report,
    confusion_matrix
)
from sklearn.calibration import CalibratedClassifierCV

import lightgbm as lgb
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import roc_curve


DATA_PATH = "data/processed/final_ml_yellow_features.csv"


df = pd.read_csv(DATA_PATH)

X = df.drop(columns=["label"])
y = df["label"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y,
    test_size=0.2,
    random_state=42,
    stratify=y
)


base_model = lgb.LGBMClassifier(
    objective="binary",
    n_estimators=200,
    learning_rate=0.05,
    num_leaves=31,
    max_depth=-1,
    subsample=0.9,
    colsample_bytree=0.9,
    random_state=42
)


model = CalibratedClassifierCV(
    base_model, 
    method="isotonic",
    cv=3
)

model.fit(X_train, y_train)

probs = model.predict_proba(X_test)[:, 1]
y_pred = model.predict(X_test)

# Calculate all metrics
accuracy = accuracy_score(y_test, y_pred)
precision = precision_score(y_test, y_pred)
recall = recall_score(y_test, y_pred)
f1 = f1_score(y_test, y_pred)
auc = roc_auc_score(y_test, probs)
brier = brier_score_loss(y_test, probs)

# Display results
print("=" * 50)
print("MODEL PERFORMANCE METRICS")
print("=" * 50)
print(f"Accuracy:  {accuracy:.4f}")
print(f"Precision: {precision:.4f}")
print(f"Recall:    {recall:.4f}")
print(f"F1 Score:  {f1:.4f}")
print(f"ROC-AUC:   {auc:.4f}")
print(f"Brier Score: {brier:.4f}")
print("=" * 50)

# Detailed classification report
print("\nDetailed Classification Report:")
print(classification_report(y_test, y_pred, target_names=["Legitimate", "Malicious"]))

# Confusion matrix
print("\nConfusion Matrix:")
cm = confusion_matrix(y_test, y_pred)
print(cm)

# ============================================
# CREATE VISUALIZATIONS
# ============================================

fig, axes = plt.subplots(2, 2, figsize=(14, 10))
fig.suptitle("Model Performance Visualizations", fontsize=16, fontweight='bold')

# 1. Metrics Comparison Bar Chart
ax1 = axes[0, 0]
metrics_names = ['Accuracy', 'Precision', 'Recall', 'F1 Score']
metrics_values = [accuracy, precision, recall, f1]
colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A']
bars = ax1.bar(metrics_names, metrics_values, color=colors, edgecolor='black', linewidth=1.5)
ax1.set_ylabel('Score', fontsize=11)
ax1.set_title('Classification Metrics', fontsize=12, fontweight='bold')
ax1.set_ylim([0, 1])
for bar, val in zip(bars, metrics_values):
    height = bar.get_height()
    ax1.text(bar.get_x() + bar.get_width()/2., height,
            f'{val:.4f}', ha='center', va='bottom', fontweight='bold')

# 2. Confusion Matrix Heatmap
ax2 = axes[0, 1]
sns.heatmap(cm, annot=True, fmt='d', cmap='Blues', cbar=False, ax=ax2,
           xticklabels=['Legitimate', 'Malicious'],
           yticklabels=['Legitimate', 'Malicious'])
ax2.set_ylabel('Actual', fontsize=11)
ax2.set_xlabel('Predicted', fontsize=11)
ax2.set_title('Confusion Matrix', fontsize=12, fontweight='bold')

# 3. ROC Curve
ax3 = axes[1, 0]
fpr, tpr, _ = roc_curve(y_test, probs)
ax3.plot(fpr, tpr, color='#FF6B6B', linewidth=2.5, label=f'ROC Curve (AUC={auc:.4f})')
ax3.plot([0, 1], [0, 1], color='gray', linestyle='--', linewidth=1.5, label='Random Classifier')
ax3.set_xlabel('False Positive Rate', fontsize=11)
ax3.set_ylabel('True Positive Rate', fontsize=11)
ax3.set_title('ROC Curve', fontsize=12, fontweight='bold')
ax3.legend(loc='lower right')
ax3.grid(alpha=0.3)

# 4. Additional Metrics Summary
ax4 = axes[1, 1]
ax4.axis('off')
summary_text = f"""
MODEL PERFORMANCE SUMMARY

Classification Metrics:
  • Accuracy:  {accuracy:.4f}
  • Precision: {precision:.4f}
  • Recall:    {recall:.4f}
  • F1 Score:  {f1:.4f}

Quality Metrics:
  • ROC-AUC:      {auc:.4f}
  • Brier Score:  {brier:.4f}

Test Set Size: {len(y_test)} samples
"""
ax4.text(0.1, 0.5, summary_text, fontsize=11, family='monospace',
        verticalalignment='center', bbox=dict(boxstyle='round', facecolor='wheat', alpha=0.5))

plt.tight_layout()
plt.savefig('model_performance_visualization.png', dpi=300, bbox_inches='tight')
print("\n✓ Saved visualization → model_performance_visualization.png")
plt.show()

import joblib
joblib.dump(model, "risk_model_v1.pkl")

print("Saved calibrated risk model → risk_model_v1.pkl")
