package cn.toside.music.mobile.steeringWheel;
import android.util.Log;
import android.view.KeyEvent;
import androidx.annotation.NonNull;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.modules.core.DeviceEventManagerModule;
public class SteeringWheelModule extends ReactContextBaseJavaModule {
  private static final String TAG = "SteeringWheel";
  private final ReactApplicationContext reactContext;
  private int keyCodePrev = 274;
  private int keyCodeNext = 275;
  public SteeringWheelModule(@NonNull ReactApplicationContext c) { super(c); this.reactContext = c; }
  @NonNull @Override public String getName() { return "SteeringWheelModule"; }
  @ReactMethod public void addListener(String e) {}
  @ReactMethod public void removeListeners(Integer c) {}
  @ReactMethod public void setKeyCodes(int p, int n) { keyCodePrev = p; keyCodeNext = n; }
  public boolean handleKeyDown(int keyCode, KeyEvent event) {
    if (keyCode == keyCodePrev || keyCode == KeyEvent.KEYCODE_MEDIA_PREVIOUS) { sendEvent("onPrev", keyCode); return true; }
    if (keyCode == keyCodeNext || keyCode == KeyEvent.KEYCODE_MEDIA_NEXT) { sendEvent("onNext", keyCode); return true; }
    if (keyCode == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE || keyCode == KeyEvent.KEYCODE_HEADSETHOOK) { sendEvent("onPlayPause", keyCode); return true; }
    return false;
  }
  private void sendEvent(String eventName, int keyCode) {
    if (!reactContext.hasActiveReactInstance()) return;
    com.facebook.react.bridge.WritableMap p = com.facebook.react.bridge.Arguments.createMap();
    p.putInt("keyCode", keyCode);
    p.putString("source", "steering_wheel");
    reactContext.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class).emit("SteeringWheelEvent_" + eventName, p);
  }
}
