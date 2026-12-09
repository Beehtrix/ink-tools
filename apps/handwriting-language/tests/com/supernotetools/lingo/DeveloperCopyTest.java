package com.supernotetools.lingo;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * The About page and its Developer Tools say what the plugins' say (#766): each word in `Copy`
 * equals ui-kit's `ABOUT_TEXT` or `DEVELOPER_TEXT` in packages/ui-kit/src/controlsCopy.ts.
 * Argument: the app folder.
 */
public final class DeveloperCopyTest {
  public static void main(String[] args) throws IOException {
    Path copy = Paths.get(args[0]).resolve("../../packages/ui-kit/src/controlsCopy.ts").normalize();
    String source = new String(Files.readAllBytes(copy), StandardCharsets.UTF_8);
    String[][] words = {
        {"ABOUT_TEXT = ", Copy.ABOUT},
        {"section: ", Copy.DEVELOPER_SECTION},
        {"show: ", Copy.SHOW_DEVELOPER},
        {"showNote: ", Copy.SHOW_DEVELOPER_NOTE},
        {"logs: ", Copy.LOGS},
        {"logsLabel: ", Copy.LOGS_LABEL},
        {"logsEmpty: ", Copy.LOGS_EMPTY},
        {"export: ", Copy.EXPORT_LOGS},
        {"exportNote: ", Copy.EXPORT_NOTE},
        {"exportFailed: ", Copy.EXPORT_FAILED},
        {"turnOff: ", Copy.TURN_OFF},
        {"turnOffNote: ", Copy.TURN_OFF_NOTE},
    };
    for (String[] word : words) {
      LanguageCycleTest.check(source.contains(word[0] + "'" + word[1] + "'"), "ui-kit says " + word[0] + "'" + word[1] + "'");
    }
    LanguageCycleTest.check(source.contains("exported: (path: string) => `Saved as ${path}`"), "ui-kit's exported note");
    LanguageCycleTest.check(Copy.exported("/x").equals("Saved as /x"), "the app's exported note");
    LanguageCycleTest.check(source.contains("(count === 1 ? '1 line' : `${count} lines`)"), "ui-kit's line count");
    LanguageCycleTest.check(Copy.lineCount(1).equals("1 line") && Copy.lineCount(2).equals("2 lines"), "the app's line count");
    System.out.println("DeveloperCopyTest ok");
  }
}
