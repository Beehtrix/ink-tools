package com.martonpaulo.inktools.bridge;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Plain JVM test, no framework: run by `node scripts/build.cjs --test` from the app's folder (#771). */
public final class ForegroundTest {
  private static final String SERVICE = "src/com/martonpaulo/inktools/bridge/ForegroundService.java";
  private static final String CONFIG = "res/xml/foreground_service.xml";
  /** The only reads the service makes of an event: its type, package and class names. */
  private static final Set<String> EVENT_READS =
      new HashSet<>(Arrays.asList("getEventType", "getPackageName", "getClassName"));

  public static void main(String[] args) throws IOException {
    Foreground foreground = new Foreground();
    Foreground.Change todo = foreground.onWindow("com.example.todo", "com.example.todo.TaskActivity", "com.example.ime", 1000);
    check(todo != null, "the first app is a change");
    check(todo.json.equals("{\"v\":1,\"state\":\"on\",\"package\":\"com.example.todo\",\"activity\":\"com.example.todo.TaskActivity\",\"at\":1000}"),
        "the file holds the package, the activity and the time: " + todo.json);
    check(todo.log.equals("foreground com.example.todo/com.example.todo.TaskActivity"), "the log line holds only the names");
    check(foreground.onWindow("com.example.todo", "android.app.Dialog", "com.example.ime", 1100) == null,
        "a dialog of the app in front is no change");
    check(foreground.onWindow("com.example.ime", "android.inputmethodservice.SoftInputWindow", "com.example.ime", 1200) == null,
        "the input method's window is no change");
    Foreground.Change note = foreground.onWindow("com.example.note", "com.example.note.PagesActivity$Inner", "com.example.ime", 1300);
    check(note != null && note.json.contains("\"package\":\"com.example.note\""), "another app is a change, an inner class too");
    check(foreground.onWindow("com.example.todo", "com.example.todo.TaskActivity", null, 1400) != null,
        "coming back is a change, with no input method set");
    for (String bad : new String[] {null, "", "a b", "a\"b", "a\nb", "a/b", "ü"}) {
      check(new Foreground().onWindow(bad, "X", null, 0) == null, "a package that is not a plain name is skipped: " + bad);
      check(new Foreground().onWindow("com.example.a", bad, null, 0) == null, "a class that is not a plain name is skipped: " + bad);
    }

    check(Foreground.started(5).equals("{\"v\":1,\"state\":\"on\",\"at\":5}"), "the service's start says on, with no app");
    check(Foreground.stopped(6).equals("{\"v\":1,\"state\":\"off\",\"at\":6}"), "the service's stop says off");
    check("com.example.ime".equals(Foreground.inputMethodPackage("com.example.ime/.Ime")), "the input method's package");
    check(Foreground.inputMethodPackage(null) == null && Foreground.inputMethodPackage("broken") == null, "no input method");
    check(Foreground.FOLDER.equals(Registry.StorageSharedFolder.FOLDER) && Foreground.FILE.equals("foreground.json"),
        "the file is the registry's foreground file in the shared folder");

    // The service reads only the event's type, package and class names (#771's criterion).
    String service = new String(Files.readAllBytes(Paths.get(SERVICE)), StandardCharsets.UTF_8);
    Set<String> reads = new TreeSet<>();
    Matcher call = Pattern.compile("\\bevent\\.(\\w+)\\(").matcher(service);
    while (call.find()) {
      reads.add(call.group(1));
    }
    check(EVENT_READS.containsAll(reads) && !reads.isEmpty(), "the service reads only " + EVENT_READS + " of an event: " + reads);
    for (String forbidden : new String[] {"getRootInActiveWindow", "getWindows", "getSource", "getText", "getRecord", "getContentDescription", "getParcelableData"}) {
      check(!service.contains(forbidden), "the service never calls " + forbidden);
    }
    String config = new String(Files.readAllBytes(Paths.get(CONFIG)), StandardCharsets.UTF_8);
    check(config.contains("android:canRetrieveWindowContent=\"false\""), "the service cannot read window content");
    check(config.contains("android:accessibilityEventTypes=\"typeWindowStateChanged\""), "the service gets window state events only");
    System.out.println("ForegroundTest ok");
  }

  static void check(boolean condition, String what) {
    if (!condition) {
      throw new AssertionError(what);
    }
  }
}
