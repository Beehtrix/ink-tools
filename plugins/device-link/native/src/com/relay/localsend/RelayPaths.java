package com.relay.localsend;

import com.inktools.registry.Registry;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * The folders Device Link's module may touch (#302, owner D179 A): the device's shared root and
 * the plugin's own private folder, both read from the registry's `pluginhost.file-sandbox`. A
 * path outside them, a relative path or one with a ".." segment is refused before any file call.
 * Plain Java, so JVM tests run it.
 */
final class RelayPaths {
  /** Device Link's PluginConfig.json `pluginID`, the name of its private folder. */
  static final String PLUGIN_ID = "g3nlwrvsvh61tqxz";

  /** The shared root, then `<private home>/<pluginID>` in each spelling of the host's data folder. */
  static final List<String> ROOTS = roots();

  private RelayPaths() {}

  /** Thrown with the stable code the JavaScript side reads: `BAD_PATH` or `OUTSIDE_ROOTS`. */
  static final class Refused extends IOException {
    final String code;

    Refused(String code, String message) {
      super(message);
      this.code = code;
    }
  }

  private static List<String> roots() {
    List<String> list = new ArrayList<>();
    list.add(Registry.PluginhostFileSandbox.SHARED_ROOT);
    for (String home : Registry.PluginhostFileSandbox.PRIVATE_HOMES) {
      list.add(home + "/" + PLUGIN_ID);
    }
    return Collections.unmodifiableList(list);
  }

  /** The file at `path` when it lies in {@link #ROOTS}. */
  static File check(String path) throws Refused {
    return check(path, ROOTS);
  }

  /**
   * The file at `path` when it is absolute, has no ".." segment and, with every link resolved,
   * lies in one of `roots` or is one; a link out of a root is refused too.
   */
  static File check(String path, List<String> roots) throws Refused {
    if (path == null || !path.startsWith("/")) {
      throw new Refused("BAD_PATH", "an absolute path is required: " + path);
    }
    for (String segment : path.split("/", -1)) {
      if (segment.equals("..")) {
        throw new Refused("BAD_PATH", "the path has a .. segment: " + path);
      }
    }
    File file = new File(path);
    String resolved = canonical(file, path);
    for (String root : roots) {
      String folder;
      try {
        folder = new File(root).getCanonicalPath();
      } catch (IOException unresolved) {
        continue;
      }
      if (resolved.equals(folder) || resolved.startsWith(folder + "/")) {
        return file;
      }
    }
    throw new Refused("OUTSIDE_ROOTS", "the path is outside Device Link's folders: " + path);
  }

  private static String canonical(File file, String path) throws Refused {
    try {
      return file.getCanonicalPath();
    } catch (IOException unresolved) {
      throw new Refused("BAD_PATH", "the path cannot be resolved: " + path);
    }
  }
}
