package com.probe.providers;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/** Plain JVM test, no framework: run by `npm run test:native`. */
public final class ProbeCommandFileTest {
  public static void main(String[] args) throws IOException {
    refused("/storage/emulated/0/Note/private.note");
    refused("/storage/emulated/0/MyStyle/Probe/../../Note/a.note");
    refused("/storage/emulated/0/MyStyle/Probe/sub/command.json");
    String text = ProbeCommandFile.readAll(new ByteArrayInputStream("{\"op\":\"maçã\"}".getBytes(StandardCharsets.UTF_8)));
    if (!text.equals("{\"op\":\"maçã\"}")) {
      throw new AssertionError("UTF-8 text comes back whole, was " + text);
    }
    try {
      ProbeCommandFile.readAll(new ByteArrayInputStream(new byte[ProbeCommandFile.MAX_BYTES + 1]));
      throw new AssertionError("a file over the limit is refused");
    } catch (IOException expected) {
      // refused, as it must be
    }
    inFolder();
    System.out.println("ProbeCommandFileTest ok");
  }

  /** A file in the folder is read whole; one in the folder over the limit is refused by its size (#302). */
  static void inFolder() throws IOException {
    File folder = Files.createTempDirectory("probe-command").toFile();
    File command = new File(folder, "command.json");
    File large = new File(folder, "large.json");
    try {
      Files.write(command.toPath(), "{\"op\":\"ping\"}".getBytes(StandardCharsets.UTF_8));
      String text = ProbeCommandFile.read(command.getPath(), folder.getPath());
      if (!text.equals("{\"op\":\"ping\"}")) {
        throw new AssertionError("a command file in the folder is read, was " + text);
      }
      try (RandomAccessFile file = new RandomAccessFile(large, "rw")) {
        file.setLength(ProbeCommandFile.MAX_BYTES + 1L);
      }
      try {
        ProbeCommandFile.read(large.getPath(), folder.getPath());
        throw new AssertionError("a file in the folder over the limit is refused");
      } catch (IOException error) {
        if (!error.getMessage().startsWith("larger than ")) {
          throw new AssertionError("refused for the wrong reason: " + error.getMessage());
        }
      }
    } finally {
      command.delete();
      large.delete();
      folder.delete();
    }
  }

  static void refused(String path) {
    try {
      ProbeCommandFile.read(path);
    } catch (IOException error) {
      if (error.getMessage().startsWith("not in ")) {
        return;
      }
      throw new AssertionError("refused for the wrong reason: " + error.getMessage());
    }
    throw new AssertionError("a path outside the folder is refused: " + path);
  }
}
