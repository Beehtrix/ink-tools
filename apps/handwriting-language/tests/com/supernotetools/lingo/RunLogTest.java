package com.supernotetools.lingo;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Date;
import java.util.List;

/** The Developer Tools' run log (#766): the plugins' line format, the bound, the order and the export. */
public final class RunLogTest {
  public static void main(String[] args) throws IOException {
    RunLog log = new RunLog(1000);
    LanguageCycleTest.check(log.lines().isEmpty(), "a new log is empty");
    log.keep("surface=screen from=pt_BR to=en_US ms=6", 1250);
    log.keep("surface=screen error=x", 1300);
    LanguageCycleTest.check(log.lines().equals(Arrays.asList("+250ms surface=screen from=pt_BR to=en_US ms=6", "+300ms surface=screen error=x")),
        "each line has its time since the start, as plugin-files' log: " + log.lines());
    LanguageCycleTest.check(log.newestFirst().get(0).equals("+300ms surface=screen error=x"), "the Logs page shows the newest first");

    RunLog full = new RunLog(0);
    for (int index = 0; index < RunLog.MAX_LINES + 5; index++) {
      full.keep("line " + index, index);
    }
    List<String> kept = full.lines();
    LanguageCycleTest.check(kept.size() == RunLog.MAX_LINES, "the log keeps " + RunLog.MAX_LINES + " lines");
    LanguageCycleTest.check(kept.get(0).equals("+5ms line 5"), "the oldest lines go first: " + kept.get(0));

    Calendar at = Calendar.getInstance();
    at.set(2026, Calendar.DECEMBER, 9, 17, 5, 3);
    Date when = at.getTime();
    LanguageCycleTest.check(RunLog.stamp(when).equals("20261209-170503"), "the plugins' stamp");
    File folder = Files.createTempDirectory("lingo-runlog").toFile();
    try {
      File export = new File(folder, RunLog.EXPORT_FOLDER);
      File written = log.export(export, "Handwriting Language", "0.1.0 beta 15", when);
      LanguageCycleTest.check(written.getName().equals("handwriting-language-logs-20261209-170503.txt"), "the plugins' file name: " + written.getName());
      List<String> text = Files.readAllLines(written.toPath(), StandardCharsets.UTF_8);
      LanguageCycleTest.check(text.equals(Arrays.asList(
          "Handwriting Language 0.1.0 beta 15, logs exported 20261209-170503, 2 lines",
          "+250ms surface=screen from=pt_BR to=en_US ms=6",
          "+300ms surface=screen error=x")), "the plugins' header, then the lines oldest first: " + text);

      File empty = new RunLog(0).export(export, "Handwriting Language", "1", new Date(when.getTime() + 1000));
      LanguageCycleTest.check(Files.readAllLines(empty.toPath(), StandardCharsets.UTF_8).get(0).endsWith(", 0 lines"),
          "an empty log still writes its header, never a success with nothing in it");

      File blocked = new File(folder, "file");
      LanguageCycleTest.check(blocked.createNewFile(), "test setup");
      try {
        log.export(new File(blocked, "EXPORT"), "Handwriting Language", "1", when);
        throw new AssertionError("an export that cannot write must fail");
      } catch (IOException expected) {
        // the screen says it was not saved
      }
    } finally {
      for (File file : new File[] {new File(folder, RunLog.EXPORT_FOLDER), folder}) {
        File[] children = file.listFiles();
        if (children != null) {
          for (File child : children) {
            Files.deleteIfExists(child.toPath());
          }
        }
      }
      Files.deleteIfExists(folder.toPath());
    }
    System.out.println("RunLogTest ok");
  }
}
