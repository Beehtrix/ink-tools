package com.inktools.languages;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * The Java reader over the one case table every language-registry reader runs (#500),
 * {@code registry/languages/cases.json}; run by the packages gate from {@code packages/sn-adapter},
 * {@code npm run test:native} in packages/ (#254).
 */
public final class LanguagesTest {
  private static final String CASES = "../../registry/languages/cases.json";

  private static int checked;

  private static void check(Object got, Object want, String what) {
    if (!Objects.equals(got, want)) {
      throw new AssertionError(what + ": got " + got + ", want " + want);
    }
    checked++;
  }

  @SuppressWarnings("unchecked")
  private static List<Map<String, Object>> rows(Map<String, Object> cases, String name) {
    return (List<Map<String, Object>>) cases.get(name);
  }

  @SuppressWarnings("unchecked")
  public static void main(String[] args) throws IOException {
    // Another build (Handwriting Language's) runs it from its own folder and names the table.
    String path = args.length > 0 ? args[0] : CASES;
    String text = new String(Files.readAllBytes(Paths.get(path)), StandardCharsets.UTF_8);
    Map<String, Object> cases = (Map<String, Object>) new Json(text).value();
    for (Map<String, Object> row : rows(cases, "fold")) {
      String language = (String) row.get("language");
      check(Languages.foldToGrid((String) row.get("text"), language), row.get("grid"), "fold " + row.get("text"));
    }
    for (Map<String, Object> row : rows(cases, "accents")) {
      check(Languages.withoutAccents((String) row.get("text")), row.get("plain"), "accents " + row.get("text"));
    }
    for (Map<String, Object> row : rows(cases, "codes")) {
      String language = (String) row.get("language");
      check(Languages.languageTag(language), row.get("tag"), "tag " + language);
      check(Languages.tabletLocale(language), row.get("tablet"), "tablet " + language);
      check(Languages.wikipediaCode(language), row.get("wikipedia"), "wikipedia " + language);
      check(Languages.apertiumCode(language), row.get("apertium"), "apertium " + language);
      check(Languages.languageLabel(language), row.get("label"), "label " + language);
    }
    for (Map<String, Object> row : rows(cases, "pairs")) {
      check(Languages.pairId((String) row.get("from"), (String) row.get("to")), row.get("id"), "pair " + row.get("id"));
    }
    // A decomposed mark folds like the composed letter: «a» + U+0303 reads «a».
    check(Languages.withoutAccents("não"), "nao", "a decomposed mark");
    check(Languages.withoutAccents("æ"), "ae", "a lower-case letter keeps its case");
    check(Languages.withoutAccents("7-中"), "7-中", "a character with no entry and no mark");
    if (checked == 0) {
      throw new AssertionError("the case table has no rows");
    }
    System.out.println("LanguagesTest ok, " + checked + " checks");
  }

  /** The JSON the case table uses: objects, arrays, strings, null, true and false; no numbers. */
  private static final class Json {
    private final String text;
    private int at;

    Json(String text) {
      this.text = text;
    }

    private char peek() {
      while (Character.isWhitespace(text.charAt(at))) {
        at++;
      }
      return text.charAt(at);
    }

    private void expect(char ch) {
      if (peek() != ch) {
        throw new IllegalArgumentException("cases.json: «" + ch + "» expected at " + at);
      }
      at++;
    }

    Object value() {
      char ch = peek();
      if (ch == '{') {
        Map<String, Object> map = new LinkedHashMap<>();
        at++;
        while (peek() != '}') {
          String key = string();
          expect(':');
          map.put(key, value());
          if (peek() == ',') {
            at++;
          }
        }
        at++;
        return map;
      }
      if (ch == '[') {
        List<Object> list = new ArrayList<>();
        at++;
        while (peek() != ']') {
          list.add(value());
          if (peek() == ',') {
            at++;
          }
        }
        at++;
        return list;
      }
      if (ch == '"') {
        return string();
      }
      for (String word : new String[] {"null", "true", "false"}) {
        if (text.startsWith(word, at)) {
          at += word.length();
          return "null".equals(word) ? null : Boolean.valueOf(word);
        }
      }
      throw new IllegalArgumentException("cases.json: unexpected «" + ch + "» at " + at);
    }

    private String string() {
      expect('"');
      StringBuilder out = new StringBuilder();
      while (text.charAt(at) != '"') {
        char ch = text.charAt(at++);
        if (ch != '\\') {
          out.append(ch);
          continue;
        }
        char escaped = text.charAt(at++);
        if (escaped == 'u') {
          out.append((char) Integer.parseInt(text.substring(at, at + 4), 16));
          at += 4;
        } else {
          out.append(escaped == 'n' ? '\n' : escaped == 't' ? '\t' : escaped);
        }
      }
      at++;
      return out.toString();
    }
  }
}
