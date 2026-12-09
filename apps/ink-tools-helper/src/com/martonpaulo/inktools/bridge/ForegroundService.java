package com.martonpaulo.inktools.bridge;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.provider.Settings;
import android.util.Log;
import android.view.accessibility.AccessibilityEvent;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Tells plugins which app is in front (#771): an accessibility service that reads only each window
 * event's type, package and class name (`res/xml/foreground_service.xml` asks for window state
 * events alone and no window content), and writes `Foreground`'s answer to the shared folder's
 * foreground file when the app in front changes. `ForegroundTest` fails on any other read of the
 * event. Writing that file in shared storage needs `MANAGE_EXTERNAL_STORAGE`, granted over ADB.
 */
public final class ForegroundService extends AccessibilityService {
  private final Foreground foreground = new Foreground();

  @Override
  protected void onServiceConnected() {
    write(Foreground.started(System.currentTimeMillis()), "foreground service on");
  }

  @Override
  public void onAccessibilityEvent(AccessibilityEvent event) {
    if (event == null || event.getEventType() != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
      return;
    }
    Foreground.Change change = foreground.onWindow(
        name(event.getPackageName()), name(event.getClassName()), inputMethod(), System.currentTimeMillis());
    if (change != null) {
      write(change.json, change.log);
    }
  }

  @Override
  public void onInterrupt() {}

  @Override
  public boolean onUnbind(Intent intent) {
    write(Foreground.stopped(System.currentTimeMillis()), "foreground service off");
    return super.onUnbind(intent);
  }

  private static String name(CharSequence text) {
    return text == null ? null : text.toString();
  }

  private String inputMethod() {
    return Foreground.inputMethodPackage(
        Settings.Secure.getString(getContentResolver(), Settings.Secure.DEFAULT_INPUT_METHOD));
  }

  /**
   * Writes the file whole: a temporary file, then a rename, so a plugin never reads half of it.
   * On the service's own thread: a line of about 150 bytes, written only when the app changes.
   */
  private void write(String json, String line) {
    File folder = new File(Foreground.FOLDER);
    File part = new File(folder, Foreground.FILE + ".part");
    try {
      if (!folder.isDirectory() && !folder.mkdirs()) {
        throw new IOException("the folder is missing and was not made: " + folder);
      }
      try (OutputStream out = new FileOutputStream(part)) {
        out.write(json.getBytes(StandardCharsets.UTF_8));
      }
      if (!part.renameTo(new File(folder, Foreground.FILE))) {
        throw new IOException("cannot rename " + part);
      }
      Log.i(Bridge.TAG, line);
    } catch (IOException | SecurityException error) {
      Log.w(Bridge.TAG, line + ": not written: " + error.getMessage());
    }
  }
}
