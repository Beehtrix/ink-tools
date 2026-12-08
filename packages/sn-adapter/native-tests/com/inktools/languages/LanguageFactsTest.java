package com.inktools.languages;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * {@link LanguageFacts} over a stub platform (#500): each call reaches the platform with the
 * registry's tag, a tag outside the registry fails naming it, and {@code names()} keeps only the
 * languages the platform names. The android.icu answers themselves are the Manta's check.
 */
public final class LanguageFactsTest {
  private static int checked;

  private static void check(Object got, Object want, String what) {
    if (!Objects.equals(got, want)) {
      throw new AssertionError(what + ": got " + got + ", want " + want);
    }
    checked++;
  }

  /** Answers with the tag it was given, so a test sees what reached the platform. */
  private static final class Stub implements LanguageFacts.Platform {
    @Override
    public String ownName(String tag) {
      // Names only the first row of the registry; every other language answers its tag back.
      return tag.equals(Languages.languageTag(LanguageData.LANGUAGES[1][0])) ? "Named " + tag : tag;
    }

    @Override
    public String iso3(String tag) { return "iso3 " + tag; }

    @Override
    public String plural(String tag, double count) { return "plural " + tag + " " + count; }

    @Override
    public String list(String tag, List<String> items) { return "list " + tag + " " + items; }
  }

  public static void main(String[] args) {
    LanguageFacts facts = new LanguageFacts(new Stub());
    String[] row = LanguageData.LANGUAGES[1];
    String tag = Languages.languageTag(row[0]);
    check(facts.iso3(row[0]), "iso3 " + tag, "a base code reaches the platform with its likely region");
    check(facts.plural(tag, 2), "plural " + tag + " 2.0", "plural");
    check(facts.list(tag, Arrays.asList("A", "B")), "list " + tag + " [A, B]", "list");
    check(facts.ownName(tag), "Named " + tag, "own name");

    try {
      facts.ownName("zz-ZZ");
      throw new AssertionError("a tag outside the registry was answered");
    } catch (IllegalArgumentException error) {
      check(error.getMessage().contains("zz-ZZ"), true, "the failure names the tag");
    }

    Map<String, String> names = facts.names();
    check(names.size(), 1, "names() leaves out a language the platform answers with its tag");
    check(names.get(tag), "Named " + tag, "names() keys each name by the registry's tag");

    System.out.println("LanguageFactsTest: " + checked + " checks passed");
  }
}
