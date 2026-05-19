
import joblib
import lightgbm as lgb
import sklearn
from sklearn.calibration import CalibratedClassifierCV

MODEL_PATH = "risk_model_v1.pkl"
try:
    model = joblib.load(MODEL_PATH)
    print(f"MODEL_TYPE_NAME: {model.__class__.__module__}.{model.__class__.__name__}")
    if hasattr(model, 'estimator'):
        print(f"ESTIMATOR_TYPE_NAME: {model.estimator.__class__.__module__}.{model.estimator.__class__.__name__}")
    if hasattr(model, 'base_estimator'):
         print(f"BASE_ESTIMATOR_TYPE_NAME: {model.base_estimator.__class__.__module__}.{model.base_estimator.__class__.__name__}")
    
    
    from sklearn.utils.validation import check_is_fitted
    try:
        check_is_fitted(model)
        print("MODEL_FITTED: True")
    except Exception:
        print("MODEL_FITTED: False")

    if hasattr(model, 'estimator'):
        try:
            check_is_fitted(model.estimator)
            print("ESTIMATOR_FITTED: True")
        except Exception:
            print("ESTIMATOR_FITTED: False")
            
    if hasattr(model, 'get_params'):
        print(f"MODEL_PARAMS: {model.get_params()}")
    
    
    lgbm_obj = None
    if hasattr(model, 'estimator'):
        lgbm_obj = model.estimator
    elif hasattr(model, 'calibrated_classifiers_'):
        lgbm_obj = model.calibrated_classifiers_[0].estimator
        
    if lgbm_obj and hasattr(lgbm_obj, 'get_params'):
        print(f"LGBM_PARAMS: {lgbm_obj.get_params()}")
        if hasattr(lgbm_obj, 'booster_'):
            print(f"BOOSTER_PARAMS: {lgbm_obj.booster_.dump_model()['objective']}")
            print(f"NUM_FEATURES: {lgbm_obj.booster_.num_feature()}")

    print("LOAD_SUCCESS")
except Exception as e:
    print(f"LOAD_FAIL: {e}")
