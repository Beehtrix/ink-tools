package com.inktools.files;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.MessageDigest;
import java.util.concurrent.Callable;

/**
 * The file and network checks behind the pack store's host ports (`PackHost` and `PackNeedsHost` of
 * `@ink-tools/pack-store`, #503, #728): a file's SHA-256 and size, a move, the free bytes of a folder's
 * volume and the metered answer. Plain Java, so the JVM tests run it; the module binds the Android calls.
 */
final class PackFiles {
  private static final char[] HEX = "0123456789abcdef".toCharArray();
  /** The bits of one hex digit: a byte is two of them. */
  private static final int NIBBLE_BITS = 4;
  private static final int NIBBLE_MASK = 0xf;

  private PackFiles() {}

  /** The lowercase hex SHA-256 of the file. */
  static String sha256(File file) throws Exception {
    if (!file.isFile()) {
      throw new SafePaths.Refused("NOT_FOUND", "no file at " + file);
    }
    MessageDigest digest = MessageDigest.getInstance("SHA-256");
    try (InputStream input = new FileInputStream(file)) {
      byte[] buffer = new byte[FileWrites.BUFFER];
      int read;
      while ((read = input.read(buffer)) != -1) {
        digest.update(buffer, 0, read);
      }
    }
    StringBuilder hex = new StringBuilder();
    for (byte value : digest.digest()) {
      hex.append(HEX[(value >> NIBBLE_BITS) & NIBBLE_MASK]).append(HEX[value & NIBBLE_MASK]);
    }
    return hex.toString();
  }

  /** The file's size in bytes; a missing file is refused, never 0. */
  static long size(File file) throws SafePaths.Refused {
    if (!file.isFile()) {
      throw new SafePaths.Refused("NOT_FOUND", "no file at " + file);
    }
    return file.length();
  }

  /**
   * Moves `from` to `to`, replacing `to`. In shared storage PluginHost counts a rename or a replace
   * as a delete, which needs FILE:DELETE (#62), so there the bytes are written in place and the
   * source is deleted after. shortcut: a refused delete of the source leaves it behind, and the next
   * download writes over it; upgrade when the Manta check of #729 shows a leftover file.
   */
  static void move(File from, File to) throws Exception {
    if (!from.isFile()) {
      throw new SafePaths.Refused("NOT_FOUND", "no file at " + from);
    }
    if (!SafePaths.isShared(to)) {
      if (to.exists() && !to.delete()) {
        throw new IOException("cannot replace " + to);
      }
      if (from.renameTo(to)) {
        return;
      }
    }
    try (InputStream input = new FileInputStream(from)) {
      FileWrites.writeInPlace(to, input);
    }
    from.delete();
  }

  /** The free bytes of the volume that holds `path`, read at its nearest existing folder. */
  static long freeBytes(File path) throws SafePaths.Refused {
    File at = path;
    while (at != null && !at.exists()) {
      at = at.getParentFile();
    }
    if (at == null) {
      throw new SafePaths.Refused("NOT_FOUND", "no folder holds " + path);
    }
    return at.getUsableSpace();
  }

  /**
   * The metered answer, such as on a phone hotspot: a failed check counts as metered, so the person
   * is asked rather than spending mobile data by surprise (#503).
   */
  static boolean metered(Callable<Boolean> check) {
    try {
      Boolean answer = check.call();
      return answer == null || answer;
    } catch (Throwable error) {
      return true;
    }
  }
}
