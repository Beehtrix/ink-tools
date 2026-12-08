package com.inktools.languages;

import android.icu.text.DisplayContext;
import android.icu.text.ListFormatter;
import android.icu.text.LocaleDisplayNames;
import android.icu.text.PluralRules;
import android.icu.util.ULocale;
import java.util.List;

/**
 * {@link LanguageFacts.Platform} on the tablet's own ICU (#500), android.icu, which Android 11
 * (API 30, the Manta) ships: the platform owns each language's own name and its capitalization
 * (CLDR's context transforms), so this class adds no rule of its own. Compiled only by the plugin
 * builds, against the Android jar; its logic is {@link LanguageFacts}, tested on the JVM.
 *
 * <p>shortcut: written from the Android API reference, not yet measured on the tablet; the [mac]
 * Task of #500 checks each answer on the Manta and records it in docs/supernote.md.
 */
public final class IcuPlatform implements LanguageFacts.Platform {
  private static ULocale locale(String tag) {
    return ULocale.forLanguageTag(tag);
  }

  @Override
  public String ownName(String tag) {
    ULocale locale = locale(tag);
    return LocaleDisplayNames.getInstance(locale, DisplayContext.CAPITALIZATION_FOR_UI_LIST_OR_MENU)
        .languageDisplayName(locale.getLanguage());
  }

  @Override
  public String iso3(String tag) {
    return locale(tag).getISO3Language();
  }

  @Override
  public String plural(String tag, double count) {
    return PluralRules.forLocale(locale(tag)).select(count);
  }

  @Override
  public String list(String tag, List<String> items) {
    return ListFormatter.getInstance(locale(tag)).format(items);
  }
}
