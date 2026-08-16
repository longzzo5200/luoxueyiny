package cn.toside.music.mobile;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import com.reactnativenavigation.NavigationActivity;
import cn.toside.music.mobile.steeringWheel.SteeringWheelModule;
public class MainActivity extends NavigationActivity {
  private SteeringWheelModule getModule() {
    try { return (SteeringWheelModule) getReactInstanceManager().getCurrentReactContext().getNativeModule(SteeringWheelModule.class); }
    catch (Exception e) { return null; }
  }
  private void setImmersive() {
    int f = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
      | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LOW_PROFILE;
    getWindow().getDecorView().setSystemUiVisibility(f);
    if (android.os.Build.VERSION.SDK_INT >= 28) {
      getWindow().getAttributes().layoutInDisplayCutoutMode = android.view.WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
    }
  }
  @Override protected void onCreate(Bundle b) { super.onCreate(b); setImmersive(); getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE); }
  @Override public void onWindowFocusChanged(boolean h) { super.onWindowFocusChanged(h); if (h) setImmersive(); }
  @Override public boolean onKeyDown(int k, KeyEvent e) { SteeringWheelModule m = getModule(); if (m != null && m.handleKeyDown(k, e)) return true; return super.onKeyDown(k, e); }
  @Override public boolean onKeyUp(int k, KeyEvent e) { SteeringWheelModule m = getModule(); if (m != null && m.handleKeyDown(k, e)) return true; return super.onKeyUp(k, e); }
}
