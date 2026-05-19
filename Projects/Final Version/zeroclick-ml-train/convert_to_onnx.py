
import pickle
import numpy as np
import onnx
import onnxmltools
from onnxmltools.convert.common.data_types import FloatTensorType
import joblib
from skl2onnx import convert_sklearn, update_registered_converter
from skl2onnx.common.data_types import FloatTensorType
import lightgbm as lgb
from onnxmltools.convert.lightgbm.operator_converters.LightGbm import convert_lightgbm as convert_lightgbm_op
from onnxmltools.convert.lightgbm.shape_calculators.Classifier import calculate_lightgbm_classifier_output_shapes

MODEL_PATH = "risk_model_v1.pkl"
ONNX_PATH = "risk_model_v1.onnx"

print(f"Loading model from {MODEL_PATH}...")
model = joblib.load(MODEL_PATH)

print(f"Model type: {type(model)}")

# Helper to register LGBM
def register_lgbm(model_obj):
    try:
        from onnxmltools.convert.lightgbm.operator_converters.LightGbm import convert_lightgbm as convert_lightgbm_op
        from onnxmltools.convert.lightgbm.shape_calculators.Classifier import calculate_lightgbm_classifier_output_shapes
        from skl2onnx import update_registered_converter
        import lightgbm as lgb
        
        # Get the actual LGBM class
        if hasattr(model_obj, 'estimator'):
            lgbm_obj = model_obj.estimator
        elif hasattr(model_obj, 'base_estimator'):
            lgbm_obj = model_obj.base_estimator
        elif hasattr(model_obj, 'calibrated_classifiers_'):
            lgbm_obj = model_obj.calibrated_classifiers_[0].estimator
        else:
            lgbm_obj = model_obj
            
        lgbm_class = type(lgbm_obj)
        print(f"Registering for class: {lgbm_class}")
        
        update_registered_converter(
            lgbm_class, 
            'LgbmClassifier',
            calculate_lightgbm_classifier_output_shapes,
            convert_lightgbm_op,
            options={'zipmap': [True, False], 'nocl': [True, False]}
        )
        return True
    except Exception as e:
        print(f"Registration failed: {e}")
        return False

# Define input type (20 float features)
initial_type = [('input', FloatTensorType([None, 20]))]

print("Converting to ONNX...")
register_lgbm(model)

try:
    print("Attempting BOOSTER TRANSPLANTATION (Cleanest approach)...")
    if hasattr(model, 'calibrated_classifiers_'):
        lgbm_old = model.calibrated_classifiers_[0].estimator
    elif hasattr(model, 'estimator'):
        lgbm_old = model.estimator
    else:
        lgbm_old = model
        
    if hasattr(lgbm_old, 'booster_'):
        print("Extracting model string from old booster...")
        model_str = lgbm_old.booster_.model_to_string()
        
        # Create fresh model in current env
        import lightgbm as lgb
        print("Creating fresh LGBMClassifier...")
        fresh_model = lgb.LGBMClassifier(n_estimators=lgbm_old.n_estimators if hasattr(lgbm_old, 'n_estimators') else 100)
        
        # Prime it with dummy fit (required to initialize internal C structures)
        X_dummy = np.random.rand(1, 20).astype(np.float32)
        y_dummy = np.array([0])
        fresh_model.fit(X_dummy, y_dummy)
        
        # OVERWRITE with old weights
        print("Overwriting fresh booster with transplanted weights...")
        fresh_model.booster_.free_model() # Clean current
        fresh_model.booster_.from_string(model_str)
        
        print("Converting transplanted model...")
        onnx_model = onnxmltools.convert_lightgbm(
            fresh_model, 
            initial_types=initial_type,
            target_opset=12
        )
        print("Transplantation conversion successful!")
    else:
        raise AttributeError("No booster_ found in model")

except Exception as e:
    print(f"Transplantation failed: {e}")
    print("Trying the dummy fit + convert_sklearn fallback...")
    try:
        from skl2onnx import convert_sklearn
        onnx_model = convert_sklearn(
            fresh_model,
            initial_types=initial_type,
            target_opset=12,
            options={'zipmap': False}
        )
        print("Fallback successful!")
    except Exception as e3:
        print(f"CRITICAL ERROR: All methods failed: {e3}")
        import traceback
        traceback.print_exc()
        onnx_model = None

if onnx_model:
    print(f"Saving to {ONNX_PATH}...")
    with open(ONNX_PATH, "wb") as f:
        f.write(onnx_model.SerializeToString())
    print("Process complete!")

if onnx_model:
    print(f"Saving to {ONNX_PATH}...")
    with open(ONNX_PATH, "wb") as f:
        f.write(onnx_model.SerializeToString())
    print("Process complete!")
