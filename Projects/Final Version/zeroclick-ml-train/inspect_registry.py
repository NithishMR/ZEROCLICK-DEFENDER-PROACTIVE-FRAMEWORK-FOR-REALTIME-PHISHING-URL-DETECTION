
import skl2onnx
from skl2onnx.common._registration import _converters_list

print("REGISTERED_CONVERTERS:")
for k in _converters_list:
    print(f"CONVERTER_KEY: {k}")

import onnxmltools
try:
    from onnxmltools.convert.lightgbm.operator_converters.LightGbm import convert_lightgbm
    print("LIGHTGBM_CONVERTER_IMPORTED_SUCCESSFULLY")
except Exception as e:
    print(f"LIGHTGBM_CONVERTER_IMPORT_FAIL: {e}")
