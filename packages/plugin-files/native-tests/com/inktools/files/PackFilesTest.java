package com.inktools.files;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

/** JVM tests for PackFiles (#728), run by the packages gate (`packages/native-build/package-tests.cjs`). */
public final class PackFilesTest {
  private static int failures = 0;

  private static void check(boolean condition, String name) {
    if (!condition) {
      failures++;
      System.err.println("FAIL " + name);
    }
  }

  private static boolean refused(String code, ThrowingRun run) {
    try {
      run.run();
      return false;
    } catch (SafePaths.Refused refused) {
      return refused.code.equals(code);
    } catch (Exception other) {
      return false;
    }
  }

  private interface ThrowingRun {
    void run() throws Exception;
  }

  public static void main(String[] args) throws Exception {
    File folder = Files.createTempDirectory("packfiles").toFile();
    File file = new File(folder, "abc.txt");
    Files.write(file.toPath(), "abc".getBytes(StandardCharsets.UTF_8));

    // The SHA-256 test vector of "abc" (FIPS 180-2, appendix B.1).
    check(
        PackFiles.sha256(file).equals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"),
        "the SHA-256 of abc is the published vector");
    check(PackFiles.size(file) == 3, "the size is the file's bytes");
    File missing = new File(folder, "missing.bin");
    check(refused("NOT_FOUND", () -> PackFiles.sha256(missing)), "a missing file has no hash");
    check(refused("NOT_FOUND", () -> PackFiles.size(missing)), "a missing file has no size, never 0");

    File target = new File(folder, "pack.bin");
    Files.write(target.toPath(), "older".getBytes(StandardCharsets.UTF_8));
    PackFiles.move(file, target);
    check(!file.exists(), "a move leaves no source");
    check(new String(Files.readAllBytes(target.toPath()), StandardCharsets.UTF_8).equals("abc"), "a move replaces the target");
    check(refused("NOT_FOUND", () -> PackFiles.move(missing, target)), "a move of a missing file is refused");

    check(PackFiles.freeBytes(new File(folder, "not/made/yet.bin")) > 0, "free bytes read at the nearest existing folder");
    check(PackFiles.freeBytes(folder) == folder.getUsableSpace(), "free bytes are the volume's usable space");

    check(PackFiles.metered(() -> true), "a metered network is metered");
    check(!PackFiles.metered(() -> false), "an unmetered network is not");
    check(PackFiles.metered(() -> null), "no answer counts as metered");
    check(PackFiles.metered(() -> {
      throw new SecurityException("ACCESS_NETWORK_STATE");
    }), "a failed check counts as metered");

    byte[] big = new byte[64];
    check(
        refused("TOO_LARGE", () -> FileWrites.writeAtomically(new File(folder, "big.bin"), new ByteArrayInputStream(big), 32)),
        "a download over its own limit is refused");
    check(
        FileWrites.writeAtomically(new File(folder, "fits.bin"), new ByteArrayInputStream(big), 64) == 64,
        "a download within its own limit is written");

    for (File entry : folder.listFiles()) {
      entry.delete();
    }
    folder.delete();
    if (failures > 0) {
      System.err.println(failures + " failed");
      System.exit(1);
    }
    System.out.println("PackFilesTest: all passed");
  }
}
