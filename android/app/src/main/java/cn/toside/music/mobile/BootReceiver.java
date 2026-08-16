package cn.toside.music.mobile;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
public class BootReceiver extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    String a = i.getAction(); if (a == null) return;
    if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_LOCKED_BOOT_COMPLETED.equals(a)
        || "android.intent.action.QUICKBOOT_POWERON".equals(a) || Intent.ACTION_USER_PRESENT.equals(a)) {
      Intent n = new Intent(c, MainActivity.class);
      n.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
      try { c.startActivity(n); } catch (Exception e) { Log.e("Boot", e.getMessage()); }
    }
  }
}
