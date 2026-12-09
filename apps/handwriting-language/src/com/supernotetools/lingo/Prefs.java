package com.supernotetools.lingo;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.HashSet;
import java.util.Set;

/** The app's preferences: the codes in the cycle and the «Show Developer Tools» switch (#766). */
final class Prefs {
  private static final String FILE = "lingo";
  private static final String CYCLE = "cycle";
  private static final String DEVELOPER_TOOLS = "developer_tools";

  private final SharedPreferences store;

  Prefs(Context context) {
    store = context.getSharedPreferences(FILE, Context.MODE_PRIVATE);
  }

  /** The chosen codes; LanguageCycle.DEFAULT until the owner changes them. */
  Set<String> cycle() {
    return new HashSet<>(store.getStringSet(CYCLE, new HashSet<>(LanguageCycle.DEFAULT)));
  }

  void setCycle(Set<String> codes) {
    store.edit().putStringSet(CYCLE, new HashSet<>(codes)).apply();
  }

  /** «Show Developer Tools» in About: off until the person turns it on. */
  boolean developerTools() {
    return store.getBoolean(DEVELOPER_TOOLS, false);
  }

  void setDeveloperTools(boolean show) {
    store.edit().putBoolean(DEVELOPER_TOOLS, show).apply();
  }
}
