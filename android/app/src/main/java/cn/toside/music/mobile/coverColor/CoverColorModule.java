package cn.toside.music.mobile.coverColor;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Log;

import androidx.palette.graphics.Palette;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class CoverColorModule extends ReactContextBaseJavaModule {
  private static final String TAG = "CoverColor";
  private final ReactApplicationContext reactContext;
  private final ExecutorService executor = Executors.newSingleThreadExecutor();

  CoverColorModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
  }

  @Override
  public String getName() {
    return "CoverColorModule";
  }

  @ReactMethod
  public void extractColors(final String imageUrl, final Promise promise) {
    executor.execute(() -> {
      try {
        Bitmap bitmap = loadBitmap(imageUrl);
        if (bitmap == null) {
          promise.reject("LOAD_ERROR", "无法加载图片");
          return;
        }

        // Scale down for performance (max 64px)
        if (bitmap.getWidth() > 64 || bitmap.getHeight() > 64) {
          int targetW = 64;
          int targetH = Math.max(1, (int) (bitmap.getHeight() * 64.0 / bitmap.getWidth()));
          Bitmap scaled = Bitmap.createScaledBitmap(bitmap, targetW, targetH, true);
          if (scaled != bitmap) bitmap.recycle();
          bitmap = scaled;
        }

        Palette palette = Palette.from(bitmap).generate();

        WritableMap result = Arguments.createMap();

        // Dominant color
        Palette.Swatch dominant = palette.getDominantSwatch();
        if (dominant != null) {
          result.putString("dominant", colorToHex(dominant.getRgb()));
          result.putString("dominantLight", colorToHex(dominant.getBodyTextColor()));
        } else {
          result.putString("dominant", "#666666");
          result.putString("dominantLight", "#cccccc");
        }

        // Vibrant color
        Palette.Swatch vibrant = palette.getVibrantSwatch();
        if (vibrant != null) {
          result.putString("vibrant", colorToHex(vibrant.getRgb()));
          result.putString("vibrantLight", colorToHex(vibrant.getTitleTextColor()));
        } else {
          result.putString("vibrant", "#888888");
          result.putString("vibrantLight", "#ffffff");
        }

        // Dark vibrant
        Palette.Swatch darkVibrant = palette.getDarkVibrantSwatch();
        if (darkVibrant != null) {
          result.putString("darkVibrant", colorToHex(darkVibrant.getRgb()));
        }

        // Light vibrant
        Palette.Swatch lightVibrant = palette.getLightVibrantSwatch();
        if (lightVibrant != null) {
          result.putString("lightVibrant", colorToHex(lightVibrant.getRgb()));
        }

        // Muted
        Palette.Swatch muted = palette.getMutedSwatch();
        if (muted != null) {
          result.putString("muted", colorToHex(muted.getRgb()));
        }

        // Dark muted
        Palette.Swatch darkMuted = palette.getDarkMutedSwatch();
        if (darkMuted != null) {
          result.putString("darkMuted", colorToHex(darkMuted.getRgb()));
        }

        // Light muted
        Palette.Swatch lightMuted = palette.getLightMutedSwatch();
        if (lightMuted != null) {
          result.putString("lightMuted", colorToHex(lightMuted.getRgb()));
        }

        // Top 5 swatches by population
        java.util.List<Palette.Swatch> swatches = palette.getSwatches();
        java.util.Collections.sort(swatches, (a, b) -> b.getPopulation() - a.getPopulation());
        int count = Math.min(5, swatches.size());
        WritableArray topColorsArray = Arguments.createArray();
        for (int i = 0; i < count; i++) {
          Palette.Swatch swatch = swatches.get(i);
          WritableMap colorItem = Arguments.createMap();
          colorItem.putString("color", colorToHex(swatch.getRgb()));
          colorItem.putInt("population", swatch.getPopulation());
          topColorsArray.pushMap(colorItem);
        }
        result.putArray("topColors", topColorsArray);

        bitmap.recycle();
        promise.resolve(result);
      } catch (Exception e) {
        Log.e(TAG, "extractColors error: " + e.getMessage());
        promise.reject("EXTRACT_ERROR", e.getMessage());
      }
    });
  }

  private Bitmap loadBitmap(String imageUrl) {
    try {
      if (imageUrl == null || imageUrl.isEmpty()) return null;

      // Handle local file paths
      if (imageUrl.startsWith("file://") || imageUrl.startsWith("/")) {
        String path = imageUrl.startsWith("file://") ? imageUrl.substring(7) : imageUrl;
        // Use inJustDecodeBounds to get dimensions first, then decode with sample size
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inJustDecodeBounds = true;
        BitmapFactory.decodeFile(path, opts);
        if (opts.outWidth <= 0 || opts.outHeight <= 0) return null;
        opts.inJustDecodeBounds = false;
        // Downsample for palette extraction (max 128px is enough)
        int sampleSize = Math.max(1, Math.min(opts.outWidth, opts.outHeight) / 128);
        opts.inSampleSize = sampleSize;
        return BitmapFactory.decodeFile(path, opts);
      }

      // Handle HTTP URLs
      URL url = new URL(imageUrl);
      HttpURLConnection connection = (HttpURLConnection) url.openConnection();
      connection.setDoInput(true);
      connection.setConnectTimeout(5000);
      connection.setReadTimeout(5000);
      connection.connect();
      InputStream input = connection.getInputStream();
      Bitmap bitmap = BitmapFactory.decodeStream(input);
      input.close();
      connection.disconnect();
      return bitmap;
    } catch (Exception e) {
      Log.e(TAG, "loadBitmap error: " + e.getMessage());
      return null;
    }
  }

  private String colorToHex(int color) {
    return String.format("#%06X", (0xFFFFFF & color));
  }
}
