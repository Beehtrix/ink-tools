package com.puzzles.view;

import android.util.Base64;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Writes a game page's PNG, which src/play/pages.ts passes as base64 (#386): sn-plugin-lib has no
 * call that writes bytes, and {@code insertNotePage} takes the page's background as a PNG path in
 * {@code MyStyle/} (#377). The file is written beside its target and renamed, so the host never reads
 * half a page, on a worker thread, as every file module here does. It also reads and writes the
 * text of each game's last choices, {@code choices.json} (src/play/kept.ts, #569).
 */
final class PageFileModule extends ReactContextBaseJavaModule {
  /** The module's name; src/play/pages.ts `PAGE_FILE_MODULE` names the same. */
  static final String NAME = "PuzzlesPages";

  private final ExecutorService worker = Executors.newSingleThreadExecutor();

  PageFileModule(ReactApplicationContext context) {
    super(context);
  }

  @Override
  public String getName() {
    return NAME;
  }

  /** Work for the worker thread, whose answer resolves the promise. */
  private interface Work {
    Object call() throws Exception;
  }

  /** Runs {@code work} on the worker thread: its answer resolves {@code promise}, its throw rejects it. */
  private void respond(final Promise promise, final Work work) {
    worker.execute(
        new Runnable() {
          @Override
          public void run() {
            try {
              promise.resolve(work.call());
            } catch (Throwable error) {
              String message = error.getMessage() == null ? error.toString() : error.getMessage();
              promise.reject("IO", message, error);
            }
          }
        });
  }

  /** Writes the bytes {@code base64} holds to {@code path}; resolves true once the file is in place. */
  @ReactMethod
  public void writeBase64(final String path, final String base64, final Promise promise) {
    respond(
        promise,
        () -> {
          write(new File(path), Base64.decode(base64, Base64.DEFAULT));
          return true;
        });
  }

  /** Writes {@code text} as UTF-8 to {@code path}, as a page is written; resolves true once in place. */
  @ReactMethod
  public void writeText(final String path, final String text, final Promise promise) {
    respond(
        promise,
        () -> {
          write(new File(path), text.getBytes(StandardCharsets.UTF_8));
          return true;
        });
  }

  /** Resolves with the UTF-8 text of {@code path}, or null when there is no such file. */
  @ReactMethod
  public void readText(final String path, final Promise promise) {
    respond(promise, () -> read(new File(path)));
  }

  static String read(File file) throws IOException {
    if (!file.exists()) {
      return null;
    }
    return new String(Files.readAllBytes(file.toPath()), StandardCharsets.UTF_8);
  }

  /**
   * Deletes every page PNG in {@code folder}, the ones an earlier Add Page left: the note reload of
   * an insert ends the plugin's JavaScript before it can delete its own page (device round, #386).
   * Resolves with how many it deleted; a missing folder holds none.
   */
  @ReactMethod
  public void removePages(final String folder, final Promise promise) {
    respond(promise, () -> removePngs(new File(folder)));
  }

  /**
   * Resolves with the bytes of every file under {@code folder}, its subfolders included, the line at
   * the foot of the game list shows (#541, owner D113 A); a missing folder holds none.
   */
  @ReactMethod
  public void usedBytes(final String folder, final Promise promise) {
    // A double: the bridge has no long, and a plugin folder stays far below 2^53 bytes.
    respond(promise, () -> (double) bytesIn(new File(folder)));
  }

  static long bytesIn(File folder) {
    File[] files = folder.listFiles();
    long total = 0;
    for (File file : files == null ? new File[0] : files) {
      total += file.isDirectory() ? bytesIn(file) : file.length();
    }
    return total;
  }

  static int removePngs(File folder) throws IOException {
    File[] files = folder.listFiles();
    int removed = 0;
    for (File file : files == null ? new File[0] : files) {
      String name = file.getName();
      if (!file.isFile() || !(name.endsWith(".png") || name.endsWith(".png.part"))) {
        continue;
      }
      if (!file.delete()) {
        throw new IOException("could not delete " + file);
      }
      removed++;
    }
    return removed;
  }

  static void write(File target, byte[] bytes) throws IOException {
    File folder = target.getParentFile();
    if (folder != null && !folder.isDirectory() && !folder.mkdirs()) {
      throw new IOException("could not make " + folder);
    }
    File partial = new File(target.getPath() + ".part");
    try (FileOutputStream out = new FileOutputStream(partial)) {
      out.write(bytes);
      out.getFD().sync();
    }
    if (!partial.renameTo(target)) {
      partial.delete();
      throw new IOException("could not rename " + partial + " to " + target);
    }
  }
}
