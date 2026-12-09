package com.martonpaulo.inktools.bridge;

import java.util.regex.Pattern;

/**
 * The app in front, as plugins read it (#771): `ForegroundService` passes each window event's
 * package and class name here, and writes the answer to the shared folder's foreground file
 * (registry `storage.shared-folder`, its `foregroundFile`), which sn-adapter's
 * `src/official/foreground.ts` reads. Plain Java, so the JVM tests run it.
 *
 * The file is one line of JSON, version 1:
 * `{"v":1,"state":"on","package":"<package>","activity":"<class>","at":<ms>}` when the app in front
 * changed, `{"v":1,"state":"on","at":<ms>}` when the service starts, before the first change, and
 * `{"v":1,"state":"off","at":<ms>}` when it is turned off. Nothing else is kept.
 */
final class Foreground {
  static final int VERSION = 1;
  /** The shared folder and the file plugins read. */
  static final String FOLDER = Registry.StorageSharedFolder.FOLDER;
  static final String FILE = Registry.StorageSharedFolder.FOREGROUND_FILE;

  /**
   * A package or class name and nothing else: letters, digits, `_`, `.` and `$` (an inner class).
   * A name of any other shape is not kept, so no other text reaches the file or the log, and the
   * JSON needs no escaping.
   */
  private static final Pattern NAME = Pattern.compile("[A-Za-z0-9_.$]{1,200}");

  /** What one event changed: the file's new text and the log line. */
  static final class Change {
    final String json;
    final String log;

    Change(String json, String log) {
      this.json = json;
      this.log = log;
    }
  }

  /** The package in front, null before the first change. */
  private String current;

  /**
   * The change one window event makes, or null when the app in front stays the same: an event of
   * the package already in front (a dialog or a new screen of the same app), of the input method
   * (the handwriting keyboard is a window, not an app), or with a name that is not plain.
   */
  Change onWindow(String packageName, String className, String inputMethodPackage, long at) {
    if (!plain(packageName) || !plain(className) || packageName.equals(inputMethodPackage) || packageName.equals(current)) {
      return null;
    }
    current = packageName;
    String json = "{\"v\":" + VERSION + ",\"state\":\"on\",\"package\":\"" + packageName + "\",\"activity\":\""
        + className + "\",\"at\":" + at + "}";
    return new Change(json, "foreground " + packageName + "/" + className);
  }

  /** The file's text when the service starts: on, with no app known yet. */
  static String started(long at) {
    return "{\"v\":" + VERSION + ",\"state\":\"on\",\"at\":" + at + "}";
  }

  /** The file's text when the service is turned off: plugins read «not available». */
  static String stopped(long at) {
    return "{\"v\":" + VERSION + ",\"state\":\"off\",\"at\":" + at + "}";
  }

  /** The package of the `default_input_method` setting, such as `com.example.ime/.Ime`; null without one. */
  static String inputMethodPackage(String defaultInputMethod) {
    if (defaultInputMethod == null) {
      return null;
    }
    int slash = defaultInputMethod.indexOf('/');
    return slash > 0 ? defaultInputMethod.substring(0, slash) : null;
  }

  static boolean plain(String name) {
    return name != null && NAME.matcher(name).matches();
  }
}
