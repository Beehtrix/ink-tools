package com.supernotetools.lingo;

import android.util.Log;

/**
 * The app's one way to log (#766): each line goes to logcat under the `LingoApp` tag, as before,
 * and into the run log the Developer Tools show and export.
 */
final class AppLog {
  static final String TAG = "LingoApp";

  private AppLog() {}

  static void info(String line) {
    Log.i(TAG, line);
    RunLog.APP.keep(line, System.currentTimeMillis());
  }

  static void error(String line) {
    Log.e(TAG, line);
    RunLog.APP.keep(line, System.currentTimeMillis());
  }
}
