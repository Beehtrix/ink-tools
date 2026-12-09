package com.inktools.languages;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.WritableMap;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * The platform's language facts for a plugin's JavaScript (#500), over {@link IcuPlatform}: the
 * tablet's JavaScript engine lacks those Intl parts. {@code names} is a synchronous call for the
 * languages a screen offers, made once when the screen opens, so its rows read a name with no call
 * while they draw and the plugin's load computes none; {@code iso3}, {@code plural} and
 * {@code list} are promise methods. The TypeScript port is
 * {@code src/official/languageFacts.ts}.
 *
 * <p>Each plugin registers it under its own name ({@code LassoActionsLanguages},
 * {@code PuzzlesLanguages}), since the plugins share one host process and never register one module
 * name twice (#142), as {@code BackKeyModule} is.
 */
public final class LanguagesModule extends ReactContextBaseJavaModule {
  private final String moduleName;
  private final LanguageFacts facts = new LanguageFacts(new IcuPlatform());

  public LanguagesModule(ReactApplicationContext context, String name) {
    super(context);
    moduleName = name;
  }

  @Override
  public String getName() { return moduleName; }

  /** {tag: own name} of the given languages; one the platform cannot name is left out. */
  @ReactMethod(isBlockingSynchronousMethod = true)
  public WritableMap names(ReadableArray languages) {
    List<String> tags = new ArrayList<>();
    for (int i = 0; i < languages.size(); i++) {
      tags.add(languages.getString(i));
    }
    WritableMap out = Arguments.createMap();
    for (Map.Entry<String, String> name : facts.names(tags).entrySet()) {
      out.putString(name.getKey(), name.getValue());
    }
    return out;
  }

  /** Rejects BAD_LANGUAGE for a tag outside the registry, IO for a platform failure. */
  private static void answer(Promise promise, java.util.concurrent.Callable<String> call) {
    try {
      promise.resolve(call.call());
    } catch (IllegalArgumentException error) {
      promise.reject("BAD_LANGUAGE", error.getMessage());
    } catch (Exception error) {
      promise.reject("IO", error.getClass().getName() + ": " + error.getMessage());
    }
  }

  @ReactMethod
  public void iso3(String tag, Promise promise) {
    answer(promise, () -> facts.iso3(tag));
  }

  @ReactMethod
  public void plural(String tag, double count, Promise promise) {
    answer(promise, () -> facts.plural(tag, count));
  }

  @ReactMethod
  public void list(String tag, ReadableArray items, Promise promise) {
    answer(promise, () -> {
      List<String> texts = new ArrayList<>();
      for (int i = 0; i < items.size(); i++) {
        texts.add(items.getString(i));
      }
      return facts.list(tag, texts);
    });
  }
}
