package com.inktools.languages;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The platform's language facts (#500): a language's own name, its ISO 639-3 code, a plural
 * category and a joined list, read from the platform behind {@link Platform}, so this logic runs on
 * the JVM with a stub and only {@code IcuPlatform} touches Android. Every tag is checked against the
 * language registry first: a tag outside it is an {@link IllegalArgumentException} naming the tag,
 * never a guess by the platform.
 */
public final class LanguageFacts {
  /** What the platform answers for one BCP 47 tag; {@code IcuPlatform} answers from android.icu. */
  public interface Platform {
    /** The language's name in its own language, capitalized for a list row: «Português». */
    String ownName(String tag);

    /** The ISO 639-3 code: {@code por}. */
    String iso3(String tag);

    /** The CLDR plural category of a count: {@code one}, {@code few}, {@code other}. */
    String plural(String tag, double count);

    /** The items joined as the language joins a list: «A, B e C». */
    String list(String tag, List<String> items);
  }

  private final Platform platform;

  public LanguageFacts(Platform platform) {
    this.platform = platform;
  }

  /** The tag with its likely region, or a failure naming a language outside the registry. */
  static String checked(String language) {
    // apertiumCode reads the registry's row and throws for a language it lacks; languageTag alone
    // keeps any tag that already has a region.
    Languages.apertiumCode(language);
    return Languages.languageTag(language);
  }

  public String ownName(String language) {
    return platform.ownName(checked(language));
  }

  public String iso3(String language) {
    return platform.iso3(checked(language));
  }

  public String plural(String language, double count) {
    return platform.plural(checked(language), count);
  }

  public String list(String language, List<String> items) {
    return platform.list(checked(language), items);
  }

  /**
   * {tag: own name} for each of the languages, in their order, each by its registry tag. A language
   * outside the registry, one the platform has no name for (its answer empty or only the tag
   * again) and one whose platform call throws are left out, so one bad row never stops the rest and
   * the caller shows its own name for it.
   */
  public Map<String, String> names(List<String> languages) {
    Map<String, String> out = new LinkedHashMap<>();
    for (String language : languages) {
      try {
        String tag = checked(language);
        String name = platform.ownName(tag);
        if (name != null && !name.isEmpty() && !name.equalsIgnoreCase(tag) && !name.equalsIgnoreCase(language)) {
          out.put(tag, name);
        }
      } catch (RuntimeException skipped) {
        // Left out: the caller names this language itself.
      }
    }
    return out;
  }
}
