package cn.toside.music.mobile.audioEffects;

import android.content.Intent;
import android.media.audiofx.AudioEffect;
import android.media.audiofx.BassBoost;
import android.media.audiofx.Equalizer;
import android.media.audiofx.PresetReverb;
import android.media.audiofx.Virtualizer;
import android.util.Log;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;

public class AudioEffectsModule extends ReactContextBaseJavaModule {
  private static final String TAG = "AudioEffects";

  private final ReactApplicationContext reactContext;
  private Equalizer equalizer;
  private BassBoost bassBoost;
  private Virtualizer virtualizer;
  private PresetReverb presetReverb;
  private boolean isInitialized = false;
  // audio session 0 = output mix (global), may not work on all devices
  private static final int AUDIO_SESSION_ID = 0;

  AudioEffectsModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
  }

  @Override
  public String getName() {
    return "AudioEffectsModule";
  }

  @ReactMethod
  public void initEffects(Promise promise) {
    try {
      if (isInitialized) {
        promise.resolve(true);
        return;
      }

      // Initialize Equalizer with session 0 (output mix)
      try {
        equalizer = new Equalizer(0, AUDIO_SESSION_ID);
        equalizer.setEnabled(true);
      } catch (Exception e) {
        Log.w(TAG, "Equalizer init failed: " + e.getMessage());
        equalizer = null;
      }

      // Initialize BassBoost
      try {
        bassBoost = new BassBoost(0, AUDIO_SESSION_ID);
        bassBoost.setEnabled(true);
      } catch (Exception e) {
        Log.w(TAG, "BassBoost init failed: " + e.getMessage());
        bassBoost = null;
      }

      // Initialize Virtualizer
      try {
        virtualizer = new Virtualizer(0, AUDIO_SESSION_ID);
        virtualizer.setEnabled(true);
      } catch (Exception e) {
        Log.w(TAG, "Virtualizer init failed: " + e.getMessage());
        virtualizer = null;
      }

      // Initialize PresetReverb
      try {
        presetReverb = new PresetReverb(0, AUDIO_SESSION_ID);
        presetReverb.setEnabled(true);
      } catch (Exception e) {
        Log.w(TAG, "PresetReverb init failed: " + e.getMessage());
        presetReverb = null;
      }

      isInitialized = true;
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("INIT_ERROR", e.getMessage());
    }
  }

  @ReactMethod
  public void getEqualizerBands(Promise promise) {
    if (equalizer == null) {
      promise.reject("NOT_INIT", "Equalizer not available");
      return;
    }
    try {
      short numBands = equalizer.getNumberOfBands();
      short[] range = equalizer.getBandLevelRange();
      WritableArray bands = Arguments.createArray();

      for (short i = 0; i < numBands; i++) {
        WritableMap band = Arguments.createMap();
        band.putInt("index", i);
        band.putInt("centerFreq", equalizer.getCenterFreq(i)); // in millihertz
        band.putInt("minLevel", range[0]); // in millibels
        band.putInt("maxLevel", range[1]); // in millibels
        band.putInt("currentLevel", equalizer.getBandLevel(i));
        bands.pushMap(band);
      }
      promise.resolve(bands);
    } catch (Exception e) {
      promise.reject("BAND_ERROR", e.getMessage());
    }
  }

  @ReactMethod
  public void setBandLevel(int bandIndex, int level, Promise promise) {
    if (equalizer == null) {
      promise.reject("NOT_INIT", "Equalizer not available");
      return;
    }
    try {
      equalizer.setBandLevel((short) bandIndex, (short) level);
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("SET_ERROR", e.getMessage());
    }
  }

  @ReactMethod
  public void setBassBoostStrength(int strength, Promise promise) {
    if (bassBoost == null) {
      promise.reject("NOT_INIT", "BassBoost not available");
      return;
    }
    try {
      // strength: 0-1000
      bassBoost.setStrength((short) Math.max(0, Math.min(1000, strength)));
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("SET_ERROR", e.getMessage());
    }
  }

  @ReactMethod
  public void setVirtualizerStrength(int strength, Promise promise) {
    if (virtualizer == null) {
      promise.reject("NOT_INIT", "Virtualizer not available");
      return;
    }
    try {
      virtualizer.setStrength((short) Math.max(0, Math.min(1000, strength)));
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("SET_ERROR", e.getMessage());
    }
  }

  @ReactMethod
  public void setReverbPreset(int preset, Promise promise) {
    if (presetReverb == null) {
      promise.reject("NOT_INIT", "PresetReverb not available");
      return;
    }
    try {
      // preset: 0=None, 1=SmallRoom, 2=MediumRoom, 3=LargeRoom, 4=MediumHall, 5=LargeHall, 6=Plate
      presetReverb.setPreset((short) Math.max(0, Math.min(6, preset)));
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("SET_ERROR", e.getMessage());
    }
  }

  @ReactMethod
  public void setEnabled(boolean enabled, Promise promise) {
    try {
      if (equalizer != null) equalizer.setEnabled(enabled);
      if (bassBoost != null) bassBoost.setEnabled(enabled);
      if (virtualizer != null) virtualizer.setEnabled(enabled);
      if (presetReverb != null) presetReverb.setEnabled(enabled);
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("SET_ERROR", e.getMessage());
    }
  }

  @ReactMethod
  public void releaseEffects(Promise promise) {
    try {
      if (equalizer != null) { equalizer.release(); equalizer = null; }
      if (bassBoost != null) { bassBoost.release(); bassBoost = null; }
      if (virtualizer != null) { virtualizer.release(); virtualizer = null; }
      if (presetReverb != null) { presetReverb.release(); presetReverb = null; }
      isInitialized = false;
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("RELEASE_ERROR", e.getMessage());
    }
  }

  // [v31] applyPreset - 将预设名映射到 EQ + BassBoost + Virtualizer + Reverb 组合参数
  @ReactMethod
  public void applyPreset(String presetName, Promise promise) {
    try {
      if (!isInitialized) {
        promise.reject("NOT_INIT", "AudioEffects not initialized");
        return;
      }

      switch (presetName) {
        case "off":
          // 关闭所有效果
          if (equalizer != null) {
            short[] range = equalizer.getBandLevelRange();
            short numBands = equalizer.getNumberOfBands();
            for (short i = 0; i < numBands; i++) {
              equalizer.setBandLevel(i, (short) 0);
            }
          }
          if (bassBoost != null) bassBoost.setStrength((short) 0);
          if (virtualizer != null) virtualizer.setStrength((short) 0);
          if (presetReverb != null) presetReverb.setPreset(PresetReverb.PRESET_NONE);
          break;

        case "pop":
          // 流行：中频突出，低频略增
          setEqBands(new int[]{200, 400, 0, 200, 300});
          if (bassBoost != null) bassBoost.setStrength((short) 200);
          if (virtualizer != null) virtualizer.setStrength((short) 0);
          if (presetReverb != null) presetReverb.setPreset(PresetReverb.PRESET_NONE);
          break;

        case "rock":
          // 摇滚：V型EQ，重低音，小房间混响
          setEqBands(new int[]{500, 300, -100, 300, 500});
          if (bassBoost != null) bassBoost.setStrength((short) 500);
          if (virtualizer != null) virtualizer.setStrength((short) 100);
          if (presetReverb != null) presetReverb.setPreset(PresetReverb.PRESET_SMALLROOM);
          break;

        case "classical":
          // 古典：平直EQ，大厅混响
          setEqBands(new int[]{300, 200, 0, 200, 300});
          if (bassBoost != null) bassBoost.setStrength((short) 100);
          if (virtualizer != null) virtualizer.setStrength((short) 200);
          if (presetReverb != null) presetReverb.setPreset(PresetReverb.PRESET_MEDIUMHALL);
          break;

        case "jazz":
          // 爵士：低频温暖，中频柔和
          setEqBands(new int[]{400, 200, 100, 300, 200});
          if (bassBoost != null) bassBoost.setStrength((short) 250);
          if (virtualizer != null) virtualizer.setStrength((short) 150);
          if (presetReverb != null) presetReverb.setPreset(PresetReverb.PRESET_SMALLROOM);
          break;

        case "electronic":
          // 电子：重低音+高频，强空间感
          setEqBands(new int[]{600, 300, -200, 400, 600});
          if (bassBoost != null) bassBoost.setStrength((short) 700);
          if (virtualizer != null) virtualizer.setStrength((short) 400);
          if (presetReverb != null) presetReverb.setPreset(PresetReverb.PRESET_LARGEHALL);
          break;

        case "heavy_bass":
          // 超重低音：极强低频
          setEqBands(new int[]{800, 500, 0, 0, 100});
          if (bassBoost != null) bassBoost.setStrength((short) 900);
          if (virtualizer != null) virtualizer.setStrength((short) 0);
          if (presetReverb != null) presetReverb.setPreset(PresetReverb.PRESET_NONE);
          break;

        case "vocal_enhance":
          // 人声增强：中频突出（1k-4kHz），低频减少
          setEqBands(new int[]{-200, 100, 500, 400, 100});
          if (bassBoost != null) bassBoost.setStrength((short) 100);
          if (virtualizer != null) virtualizer.setStrength((short) 50);
          if (presetReverb != null) presetReverb.setPreset(PresetReverb.PRESET_NONE);
          break;

        default:
          promise.reject("UNKNOWN_PRESET", "Unknown preset: " + presetName);
          return;
      }

      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("PRESET_ERROR", e.getMessage());
    }
  }

  // 辅助方法：设置5段EQ值（单位：millibels）
  private void setEqBands(int[] levelsMB) {
    if (equalizer == null) return;
    try {
      short numBands = equalizer.getNumberOfBands();
      for (int i = 0; i < Math.min(levelsMB.length, numBands); i++) {
        equalizer.setBandLevel((short) i, (short) levelsMB[i]);
      }
    } catch (Exception e) {
      Log.w(TAG, "setEqBands error: " + e.getMessage());
    }
  }

  @ReactMethod
  public void openSystemEffectsPanel(Promise promise) {
    try {
      if (getCurrentActivity() == null) {
        promise.reject("PANEL_ERROR", "Activity不可用");
        return;
      }
      Intent intent = new Intent(AudioEffect.ACTION_DISPLAY_AUDIO_EFFECT_CONTROL_PANEL);
      intent.putExtra(AudioEffect.EXTRA_AUDIO_SESSION, AUDIO_SESSION_ID);
      intent.putExtra(AudioEffect.EXTRA_CONTENT_TYPE, AudioEffect.CONTENT_TYPE_MUSIC);
      if (intent.resolveActivity(reactContext.getPackageManager()) != null) {
        getCurrentActivity().startActivityForResult(intent, 1001);
        promise.resolve(true);
      } else {
        promise.reject("PANEL_ERROR", "当前设备未安装音效面板应用");
      }
    } catch (Exception e) {
      promise.reject("PANEL_ERROR", "系统音效面板不可用: " + e.getMessage());
    }
  }

  @ReactMethod
  public void getAvailableEffects(Promise promise) {
    try {
      AudioEffect.Descriptor[] effects = AudioEffect.queryEffects();
      WritableArray result = Arguments.createArray();
      for (AudioEffect.Descriptor desc : effects) {
        WritableMap item = Arguments.createMap();
        item.putString("name", desc.name != null ? desc.name : "Unknown");
        item.putString("type", desc.type.toString());
        item.putBoolean("isBuiltIn", desc.implementor != null && desc.implementor.contains("Android"));
        result.pushMap(item);
      }
      promise.resolve(result);
    } catch (Exception e) {
      promise.reject("QUERY_ERROR", e.getMessage());
    }
  }
}
