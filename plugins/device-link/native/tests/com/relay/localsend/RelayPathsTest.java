package com.relay.localsend;

import com.inktools.registry.Registry;
import java.io.File;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.List;

/** Plain JVM test, no framework: run by `npm run test:native` (#302, owner D179 A). */
public final class RelayPathsTest {
  public static void main(String[] args) throws Exception {
    // The real roots come from the registry: the shared root and the plugin's private folder.
    String shared = Registry.PluginhostFileSandbox.SHARED_ROOT;
    check(RelayPaths.ROOTS.get(0).equals(shared), "the shared root is a root");
    for (String home : Registry.PluginhostFileSandbox.PRIVATE_HOMES) {
      check(RelayPaths.ROOTS.contains(home + "/" + RelayPaths.PLUGIN_ID),
          "the private folder in " + home + " is a root");
      refused(home + "/another-plugin/settings.json", RelayPaths.ROOTS, "OUTSIDE_ROOTS",
          "another plugin's private folder");
    }
    check(RelayPaths.ROOTS.size() == 1 + Registry.PluginhostFileSandbox.PRIVATE_HOMES.size(),
        "no other root");
    refused("/data/local/tmp/x.png", RelayPaths.ROOTS, "OUTSIDE_ROOTS", "a system folder");

    File base = Files.createTempDirectory("relay-paths-").toFile().getCanonicalFile();
    File root = new File(base, "root");
    File outside = new File(base, "outside");
    root.mkdirs();
    outside.mkdirs();
    List<String> roots = Arrays.asList(root.getPath());
    try {
      String inside = root.getPath() + "/Note/Plan.note";
      check(RelayPaths.check(inside, roots).getPath().equals(inside), "a path in a root passes");
      check(RelayPaths.check(root.getPath(), roots) != null, "the root itself passes");
      check(RelayPaths.check(root.getPath() + "/tmp/", roots) != null,
          "a folder with a trailing slash passes");
      refused(outside.getPath() + "/x.txt", roots, "OUTSIDE_ROOTS", "a path outside every root");
      refused(root.getPath() + "-other/x.txt", roots, "OUTSIDE_ROOTS", "a sibling sharing the prefix");
      refused(root.getPath() + "/../outside/x.txt", roots, "BAD_PATH", "a .. segment");
      refused(root.getPath() + "/a/../b.txt", roots, "BAD_PATH", "a .. segment that stays inside");
      refused("Note/Plan.note", roots, "BAD_PATH", "a relative path");
      refused(null, roots, "BAD_PATH", "no path");
      File link = new File(root, "escape");
      Files.createSymbolicLink(link.toPath(), outside.toPath());
      refused(link.getPath() + "/x.txt", roots, "OUTSIDE_ROOTS", "a link out of the root");
      link.delete();
    } finally {
      root.delete();
      outside.delete();
      base.delete();
    }
    System.out.println("RelayPathsTest passed");
  }

  private static void refused(String path, List<String> roots, String code, String what)
      throws Exception {
    try {
      RelayPaths.check(path, roots);
    } catch (RelayPaths.Refused expected) {
      check(expected.code.equals(code), what + ": expected " + code + ", got " + expected.code);
      return;
    }
    throw new AssertionError(what + " must be refused");
  }

  private static void check(boolean condition, String message) {
    if (!condition) {
      throw new AssertionError(message);
    }
  }
}
