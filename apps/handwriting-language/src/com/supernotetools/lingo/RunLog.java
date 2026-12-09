package com.supernotetools.lingo;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * The run log the Developer Tools show (#766): every `LingoApp` log line, in memory, in the
 * plugins' format (`packages/plugin-files/src/log.ts`): `+<ms>ms <line>`, the time since the log
 * started, the newest 2000 kept. Export Logs writes it to one text file in the EXPORT folder, with
 * the plugins' header and file name (`developerTools.ts`). It holds what logcat holds and nothing
 * more, so the rule that no secret is logged stays the one rule. Pure Java, so the JVM tests run it.
 */
final class RunLog {
  /** As plugin-files' `LOG_MAX_LINES`. */
  static final int MAX_LINES = 2000;
  /** The tablet's export folder, which Supernote Cloud uploads (sn-adapter's `EXPORT_FOLDER`). */
  static final String EXPORT_FOLDER = "EXPORT";

  private final List<String> lines = new ArrayList<>();
  private final long started;

  RunLog(long startedMs) {
    started = startedMs;
  }

  /** The app's one log, started with the process. */
  static final RunLog APP = new RunLog(System.currentTimeMillis());

  /** Keeps `line` with its time since the log started; drops the oldest past `MAX_LINES`. */
  synchronized void keep(String line, long atMs) {
    lines.add("+" + (atMs - started) + "ms " + line);
    if (lines.size() > MAX_LINES) {
      lines.subList(0, lines.size() - MAX_LINES).clear();
    }
  }

  /** The kept lines, oldest first, as the export writes them. */
  synchronized List<String> lines() {
    return new ArrayList<>(lines);
  }

  /** The kept lines, newest first, as the Logs page shows them. */
  List<String> newestFirst() {
    List<String> copy = lines();
    Collections.reverse(copy);
    return copy;
  }

  /** `20261209-170503`, the local time, as plugin-files' `exportStamp`. */
  static String stamp(Date at) {
    return new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(at);
  }

  /** `<folder>/<app>-logs-<stamp>.txt`, the app's name in lower case with dashes, as plugin-files' `exportPath`. */
  static File exportFile(File folder, String app, Date at) {
    return new File(folder, app.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-") + "-logs-" + stamp(at) + ".txt");
  }

  /**
   * Writes the log, oldest first under the plugins' header, to one new file in `folder`; answers
   * the file. An empty log still writes the header, so the export never succeeds unseen.
   */
  File export(File folder, String app, String versionName, Date at) throws IOException {
    File target = exportFile(folder, app, at);
    List<String> kept = lines();
    if (!folder.isDirectory() && !folder.mkdirs()) {
      throw new IOException("no export folder at " + folder);
    }
    try (Writer out = new OutputStreamWriter(new FileOutputStream(target), StandardCharsets.UTF_8)) {
      out.write(app + " " + versionName + ", logs exported " + stamp(at) + ", " + kept.size() + " lines\n");
      for (String line : kept) {
        out.write(line);
        out.write('\n');
      }
    }
    return target;
  }
}
